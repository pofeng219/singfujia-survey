import { describe, it, expect, afterEach } from 'vitest';
import {
    normalizeVoiceText,
    normalizeVoiceNumeric,
    parseChineseNumberString,
} from '../utils/inputNormalization';
import {
    DRAFT_PROMPT_MAX_AGE_MS,
    CLOUD_CONFLICT_TOLERANCE_MS,
    shouldPromptDraftRecovery,
    isDataDirty,
    hasCloudSaveConflict,
} from '../hooks/useSurveyDrafts';
import {
    isTextEditableElement,
    computeMobileViewportMetrics,
} from '../hooks/useMobileKeyboard';
import { INITIAL_STATE, createInitialState } from '../constants';
import * as PreviewShared from '../components/preview/PreviewShared';
import * as PreviewFormatters from '../components/preview/PreviewFormatters';
import * as PreviewChrome from '../components/preview/PreviewChrome';
import * as PreviewBlocks from '../components/preview/PreviewBlocks';

describe('1. 語音輸入文字清理與數字正規化 (inputNormalization)', () => {
    it('normalizeVoiceText 應去除頭尾空白、轉換全形數字與空白，並保留中文地址與地名', () => {
        expect(normalizeVoiceText('  　台南市東區　三民路 １２３ 號　 ')).toBe('台南市東區 三民路 123 號');
        expect(normalizeVoiceText('主臥窗框滲水 ， 已做防水 。 ')).toBe('主臥窗框滲水，已做防水。');
        expect(normalizeVoiceText('仁愛段二小段 １２３－４')).toBe('仁愛段二小段 123-4');
        expect(normalizeVoiceText('三民區十全一路')).toBe('三民區十全一路');
        expect(normalizeVoiceText('   　　  ')).toBe('');
    });

    it('normalizeVoiceNumeric 應將全形數字與口語中文數字正確轉換為標準數字', () => {
        expect(normalizeVoiceNumeric('  １２．５  ')).toBe('12.5');
        expect(normalizeVoiceNumeric('三')).toBe('3');
        expect(normalizeVoiceNumeric('十')).toBe('10');
        expect(normalizeVoiceNumeric('十二')).toBe('12');
        expect(normalizeVoiceNumeric('二十五')).toBe('25');
        expect(normalizeVoiceNumeric('三點五')).toBe('3.5');
        expect(normalizeVoiceNumeric('零點七五')).toBe('0.75');
        expect(normalizeVoiceNumeric('二點零五')).toBe('2.05');
        expect(normalizeVoiceNumeric('兩百')).toBe('200');
        expect(normalizeVoiceNumeric('兩百五')).toBe('250');
        expect(normalizeVoiceNumeric('一百零五')).toBe('105');
        expect(normalizeVoiceNumeric('兩千')).toBe('2000');
        expect(normalizeVoiceNumeric('一千五')).toBe('1500');
        expect(normalizeVoiceNumeric('一萬五')).toBe('15000');
        expect(normalizeVoiceNumeric('一一二年')).toBe('112年');
        expect(normalizeVoiceNumeric('約三點五公尺')).toBe('約3.5公尺');
        expect(normalizeVoiceNumeric('１２３－４')).toBe('123-4');
        expect(normalizeVoiceNumeric('不詳')).toBe('不詳');
        expect(normalizeVoiceNumeric('   ')).toBe('');
    });

    it('parseChineseNumberString 面對無效或多重小數點格式應回傳 null', () => {
        expect(parseChineseNumberString('')).toBeNull();
        expect(parseChineseNumberString('三點五點二')).toBeNull();
        expect(parseChineseNumberString('三點')).toBeNull();
    });
});

describe('2. 草稿生命週期、7 天彈窗門檻、空白清除與雲端衝突檢查 (useSurveyDrafts)', () => {
    it('shouldPromptDraftRecovery 應僅於 7 天內主動彈窗提示，超過 7 天或無效時間不彈窗', () => {
        const now = 1_700_000_000_000;
        expect(shouldPromptDraftRecovery(now - 60_000, now)).toBe(true);
        expect(shouldPromptDraftRecovery(now - DRAFT_PROMPT_MAX_AGE_MS, now)).toBe(true);
        expect(shouldPromptDraftRecovery(now - DRAFT_PROMPT_MAX_AGE_MS - 1, now)).toBe(false);
        expect(shouldPromptDraftRecovery(0, now)).toBe(false);
        expect(shouldPromptDraftRecovery(Number.NaN, now)).toBe(false);
    });

    it('isDataDirty 應忽略純空白字元與清空後的空白欄位，僅在留有實質內容時回傳 true', () => {
        const blank = createInitialState();
        expect(isDataDirty(blank, INITIAL_STATE)).toBe(false);

        const whitespaceOnly = {
            ...blank,
            caseName: '   　  ',
            address: '\t  \n',
            q1_other: '   ',
            accessType: ['   ', ''],
        };
        expect(isDataDirty(whitespaceOnly, INITIAL_STATE)).toBe(false);

        const edited = { ...blank, caseName: '東區透天' };
        expect(isDataDirty(edited, INITIAL_STATE)).toBe(true);

        const clearedBack = { ...edited, caseName: '   ' };
        expect(isDataDirty(clearedBack, INITIAL_STATE)).toBe(false);
    });

    it('hasCloudSaveConflict 應於雲端版本新於本機載入版本且超過容忍誤差時回傳 true', () => {
        const baseTs = 1_700_000_000_000;
        expect(hasCloudSaveConflict(baseTs, baseTs + CLOUD_CONFLICT_TOLERANCE_MS + 1)).toBe(true);
        expect(hasCloudSaveConflict(baseTs, baseTs + 60_000)).toBe(true);
        expect(hasCloudSaveConflict(baseTs, baseTs + CLOUD_CONFLICT_TOLERANCE_MS)).toBe(false);
        expect(hasCloudSaveConflict(baseTs, baseTs)).toBe(false);
        expect(hasCloudSaveConflict(baseTs, baseTs - 5000)).toBe(false);
        expect(hasCloudSaveConflict(null, baseTs)).toBe(false);
        expect(hasCloudSaveConflict(baseTs, null)).toBe(false);
    });
});

describe('3. 手機鍵盤可視區計算與輸入元素偵測 (useMobileKeyboard)', () => {
    const origHTMLElement = (globalThis as any).HTMLElement;
    const origHTMLInputElement = (globalThis as any).HTMLInputElement;
    const origHTMLTextAreaElement = (globalThis as any).HTMLTextAreaElement;

    afterEach(() => {
        (globalThis as any).HTMLElement = origHTMLElement;
        (globalThis as any).HTMLInputElement = origHTMLInputElement;
        (globalThis as any).HTMLTextAreaElement = origHTMLTextAreaElement;
    });

    it('computeMobileViewportMetrics 應正確計算 iOS Safari 鍵盤開啟、偏移夾限與收合狀態', () => {
        // iPhone screen 730px, keyboard takes 360px -> visualViewport 370px, offsetTop 120px
        const opened = computeMobileViewportMetrics(730, 370, 120, false);
        expect(opened.vh).toBe(370);
        expect(opened.safeOffsetTop).toBe(120);
        expect(opened.keyboardOpened).toBe(true);
        expect(opened.keyboardDismissed).toBe(false);

        // Overscrolled offsetTop gets safely clamped to maxOffset (730 - 370 = 360)
        const clamped = computeMobileViewportMetrics(730, 370, 500, true);
        expect(clamped.safeOffsetTop).toBe(360);

        // Keyboard dismissed back to full height
        const dismissed = computeMobileViewportMetrics(730, 725, 0, true);
        expect(dismissed.keyboardOpened).toBe(false);
        expect(dismissed.keyboardDismissed).toBe(true);
        expect(dismissed.safeOffsetTop).toBe(0);

        // iOS WKWebView / LINE in-app browser: window.innerHeight also shrinks to 370 to match visualViewport
        const wkWebViewResized = computeMobileViewportMetrics(370, 370, 0, true, 730);
        expect(wkWebViewResized.vh).toBe(370);
        expect(wkWebViewResized.safeOffsetTop).toBe(0);
        expect(wkWebViewResized.keyboardOpened).toBe(true);
        expect(wkWebViewResized.keyboardDismissed).toBe(false);

        // Once WKWebView keyboard closes, both window.innerHeight and visualViewport return to ~730
        const wkWebViewClosed = computeMobileViewportMetrics(730, 730, 0, true, 730);
        expect(wkWebViewClosed.keyboardOpened).toBe(false);
        expect(wkWebViewClosed.keyboardDismissed).toBe(true);
    });

    it('isTextEditableElement 應只針對可打字的輸入元素回傳 true，排除勾選框與唯讀欄位', () => {
        class FakeHTMLElement {
            isContentEditable = false;
        }
        class FakeHTMLInputElement extends FakeHTMLElement {
            type = 'text';
            readOnly = false;
            disabled = false;
            constructor(type = 'text', readOnly = false, disabled = false) {
                super();
                this.type = type;
                this.readOnly = readOnly;
                this.disabled = disabled;
            }
        }
        class FakeHTMLTextAreaElement extends FakeHTMLElement {
            readOnly = false;
            disabled = false;
            constructor(readOnly = false, disabled = false) {
                super();
                this.readOnly = readOnly;
                this.disabled = disabled;
            }
        }

        (globalThis as any).HTMLElement = FakeHTMLElement;
        (globalThis as any).HTMLInputElement = FakeHTMLInputElement;
        (globalThis as any).HTMLTextAreaElement = FakeHTMLTextAreaElement;

        expect(isTextEditableElement(new FakeHTMLInputElement('text') as unknown as EventTarget)).toBe(true);
        expect(isTextEditableElement(new FakeHTMLInputElement('number') as unknown as EventTarget)).toBe(true);
        expect(isTextEditableElement(new FakeHTMLInputElement('tel') as unknown as EventTarget)).toBe(true);
        expect(isTextEditableElement(new FakeHTMLTextAreaElement() as unknown as EventTarget)).toBe(true);

        expect(isTextEditableElement(new FakeHTMLInputElement('checkbox') as unknown as EventTarget)).toBe(false);
        expect(isTextEditableElement(new FakeHTMLInputElement('radio') as unknown as EventTarget)).toBe(false);
        expect(isTextEditableElement(new FakeHTMLInputElement('button') as unknown as EventTarget)).toBe(false);
        expect(isTextEditableElement(new FakeHTMLInputElement('text', true, false) as unknown as EventTarget)).toBe(false);
        expect(isTextEditableElement(new FakeHTMLInputElement('text', false, true) as unknown as EventTarget)).toBe(false);
        expect(isTextEditableElement(new FakeHTMLTextAreaElement(true, false) as unknown as EventTarget)).toBe(false);
        expect(isTextEditableElement(null)).toBe(false);
    });
});

describe('4. 共用預覽模組拆分相容性驗證 (PreviewShared / Formatters / Chrome / Blocks)', () => {
    it('PreviewShared 應完整向後相容匯出所有格式化函式、版頭頁尾與複雜區塊元件', () => {
        expect(PreviewShared.formatAccessLandAddress).toBe(PreviewFormatters.formatAccessLandAddress);
        expect(PreviewShared.formatMeters).toBe(PreviewFormatters.formatMeters);
        expect(PreviewShared.formatCentimeters).toBe(PreviewFormatters.formatCentimeters);
        expect(PreviewShared.normalizePreviewData).toBe(PreviewFormatters.normalizePreviewData);

        expect(PreviewShared.PreviewResult).toBe(PreviewChrome.PreviewResult);
        expect(PreviewShared.CheckRow).toBe(PreviewChrome.CheckRow);
        expect(PreviewShared.SectionHeader).toBe(PreviewChrome.SectionHeader);
        expect(PreviewShared.TableHeaderRow).toBe(PreviewChrome.TableHeaderRow);
        expect(PreviewShared.SingfujiaLogo).toBe(PreviewChrome.SingfujiaLogo);
        expect(PreviewShared.Watermark).toBe(PreviewChrome.Watermark);
        expect(PreviewShared.Footer).toBe(PreviewChrome.Footer);

        expect(PreviewShared.ParkingContent).toBe(PreviewBlocks.ParkingContent);
        expect(PreviewShared.LandDisputeBlock).toBe(PreviewBlocks.LandDisputeBlock);
        expect(PreviewShared.LandExproBlock).toBe(PreviewBlocks.LandExproBlock);
        expect(PreviewShared.LandAccessPreviewBuildingStyle).toBe(PreviewBlocks.LandAccessPreviewBuildingStyle);
    });
});
