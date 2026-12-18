// Локальная модель смысла (эмбеддинги) для раскладки вкладок. Скачивается только по кнопке,
// хранится в кэше браузера, работает без интернета. Вкладки никуда не отправляются: модель считает на месте.
import type { FeatureExtractionPipeline, ProgressInfo } from '@huggingface/transformers';
import type { Vec } from './plan';
import { t } from '../i18n';
import ortWasm from '../../../node_modules/onnxruntime-web/dist/ort-wasm-simd-threaded.wasm?url';

export type ModelKey = 'small';

export const MODELS: Record<ModelKey, { id: string; label: string; size: number; note: string }> = {
  // Подписи берутся из словаря при обращении: язык мог смениться.
  small: {
    id: 'Xenova/multilingual-e5-small',
    get label() {
      return t('aiplan.modelSmall');
    },
    size: 118,
    get note() {
      return t('aiplan.modelSmallNote');
    },
  },
  // multilingual-e5-base (279 МБ) пробовали: на наборе из 82 вкладок раскладывает не лучше, а весит вдвое больше.
};

const CACHE = 'transformers-cache';
const FILE = 'onnx/model_quantized.onnx';

let current: { key: ModelKey; pipe: FeatureExtractionPipeline } | null = null;
let loading: { key: ModelKey; promise: Promise<FeatureExtractionPipeline> } | null = null;

async function lib() {
  const t = await import('@huggingface/transformers');
  // Модель берём из кэша или скачиваем с Hugging Face; движок ONNX лежит в самом расширении.
  const local = Boolean((await chrome.storage.local.get('aiLocalModels')).aiLocalModels);
  t.env.allowLocalModels = local;
  t.env.localModelPath = chrome.runtime.getURL('models/');
  t.env.allowRemoteModels = true;
  t.env.useBrowserCache = true;
  const wasm = t.env.backends.onnx.wasm!;
  wasm.wasmPaths = { wasm: new URL(ortWasm, location.href).href };
  wasm.numThreads = 1;
  wasm.proxy = false;
  return t;
}

export interface Progress {
  loaded: number;
  total: number;
}

// Загружает модель (из кэша или из сети). onProgress — для полосы загрузки.
export function loadModel(key: ModelKey, onProgress?: (p: Progress) => void): Promise<FeatureExtractionPipeline> {
  if (current?.key === key) return Promise.resolve(current.pipe);
  if (loading?.key === key) return loading.promise;
  const files = new Map<string, Progress>();
  const promise = (async () => {
    const t = await lib();
    const pipe = (await t.pipeline('feature-extraction', MODELS[key].id, {
      dtype: 'q8',
      device: 'wasm',
      progress_callback: (info: ProgressInfo) => {
        if (info.status !== 'progress' || !onProgress) return;
        files.set(info.file, { loaded: info.loaded, total: info.total });
        let loaded = 0;
        let total = 0;
        for (const f of files.values()) {
          loaded += f.loaded;
          total += f.total;
        }
        onProgress({ loaded, total: Math.max(total, MODELS[key].size * 1e6) });
      },
    })) as FeatureExtractionPipeline;
    current = { key, pipe };
    return pipe;
  })();
  loading = { key, promise };
  promise.catch(() => undefined).finally(() => {
    if (loading?.promise === promise) loading = null;
  });
  return promise;
}

export const loadedModel = () => current?.key ?? null;

// Векторы текстов (нормированные). e5 ждёт приставку «query: ».
export async function embed(key: ModelKey, texts: string[], onStep?: (done: number) => void): Promise<Vec[]> {
  const pipe = await loadModel(key);
  const out: Vec[] = [];
  for (let i = 0; i < texts.length; i += 32) {
    const batch = texts.slice(i, i + 32).map((t) => 'query: ' + t.slice(0, 300));
    const tensor = await pipe(batch, { pooling: 'mean', normalize: true });
    const dims = tensor.dims[1];
    const data = tensor.data as Float32Array;
    for (let j = 0; j < batch.length; j++) out.push(data.slice(j * dims, (j + 1) * dims));
    onStep?.(Math.min(texts.length, i + 32));
  }
  return out;
}

async function cachedUrls() {
  if (!('caches' in globalThis)) return [];
  const cache = await caches.open(CACHE);
  return (await cache.keys()).map((r) => r.url);
}

// Скачана ли модель: файл весов лежит в кэше (или в самом расширении — для тестов).
export async function isDownloaded(key: ModelKey) {
  const id = MODELS[key].id;
  if ((await cachedUrls()).some((url) => url.includes(id) && url.endsWith(FILE))) return true;
  return Boolean((await chrome.storage.local.get('aiLocalModels')).aiLocalModels) && key === 'small';
}

// Удаляет файлы модели из кэша, освобождая место.
export async function removeModel(key: ModelKey) {
  const id = MODELS[key].id;
  const cache = await caches.open(CACHE);
  for (const request of await cache.keys()) if (request.url.includes(id)) await cache.delete(request);
  if (current?.key === key) current = null;
}
