import { existsSync } from 'node:fs';
import { cp, mkdir, mkdtemp, rename, rm } from 'node:fs/promises';
import { join } from 'node:path';

export async function installHeroImages(nextDir: string) {
  const source = join(nextDir, 'hero-images');
  const cache = join(nextDir, 'cache');
  const images = join(cache, 'images');
  if (!existsSync(source) || existsSync(images)) return;

  await mkdir(cache, { recursive: true });
  const staging = await mkdtemp(join(cache, 'hero-'));
  try {
    await cp(source, staging, { recursive: true });
    // 두 워커 중 먼저 준비한 쪽이 디렉터리를 한 번만 공개한다.
    try {
      await rename(staging, images);
    } catch (error) {
      if (!['ENOTEMPTY', 'EEXIST'].includes((error as NodeJS.ErrnoException).code ?? '')) throw error;
    }
  } finally {
    await rm(staging, { recursive: true, force: true });
  }
}
