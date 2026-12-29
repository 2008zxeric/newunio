import { importWithRetry } from '../lib/lazyWithRetry';

type DiaryMap = Record<string, { ericNotes: string; aromatherapistNotes: string }>;

let diaryPromise: Promise<DiaryMap> | null = null;

/**
 * 日记长文块统一加载：超时+重试一次，成功后缓存复用；
 * 失败清空缓存，下次打开详情可再试（不再静默失败后永久缺文案）。
 */
export function loadDiaryMap(): Promise<DiaryMap> {
  if (!diaryPromise) {
    diaryPromise = importWithRetry(() => import('./catalogDiary'))
      .then((m) => m.PRODUCT_DIARY_MAP as DiaryMap)
      .catch((err) => {
        diaryPromise = null;
        throw err;
      });
  }
  return diaryPromise;
}
