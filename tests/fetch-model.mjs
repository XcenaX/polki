// Скачивает модель ИИ (multilingual-e5-small, ~120 МБ) в tests/models для тестов tests/ai.mjs.
// В само расширение модель не входит: пользователи качают её по кнопке в настройках.
import fs from 'node:fs';
import path from 'node:path';
import { HERE } from './harness.mjs';

const id = 'Xenova/multilingual-e5-small';
const files = ['config.json', 'tokenizer.json', 'tokenizer_config.json', 'onnx/model_quantized.onnx'];
for (const file of files) {
  const dest = path.join(HERE, 'models', id, file);
  if (fs.existsSync(dest)) continue;
  fs.mkdirSync(path.dirname(dest), { recursive: true });
  const res = await fetch(`https://huggingface.co/${id}/resolve/main/${file}`);
  if (!res.ok) throw new Error(`${file}: ${res.status}`);
  fs.writeFileSync(dest + '.part', Buffer.from(await res.arrayBuffer()));
  fs.renameSync(dest + '.part', dest);
  console.log('ok', file);
}
console.log('модель на месте:', path.join(HERE, 'models', id));
