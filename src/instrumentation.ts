export async function register() {
  // 첫 상세 요청에서 본문 정제 모듈을 동기 로드하면 같은 워커의 다른 응답도 기다린다.
  if (process.env.NEXT_RUNTIME === 'nodejs' && process.env.NODE_ENV === 'production') {
    const { installHeroImages } = await import('./lib/hero-cache');
    await Promise.all([
      import('jsdom'),
      installHeroImages(/* turbopackIgnore: true */ process.cwd() + '/.next').catch(() => {
        console.warn('홈 이미지 캐시를 사용하지 못해 요청 시 생성합니다.');
      }),
    ]);
  }
}
