interface AdminPageInfo {
  title: string;
  backLink?: string;
  backText?: string;
  useHeaderHeading?: boolean;
}

export const adminRoutes: Record<string, AdminPageInfo> = {
  '/admin': { title: '관리자 대시보드', useHeaderHeading: true },
  '/admin/analytics': { title: '방문 통계' },
  '/admin/personal-info': { title: '개인정보 관리' },
  '/admin/blog': { title: '블로그 관리' },
  '/admin/blog/new': { title: '새 블로그 포스트 작성', backLink: '/admin/blog', backText: '블로그 관리로 돌아가기' },
  '/admin/blog/edit': { title: '블로그 포스트 수정', backLink: '/admin/blog', backText: '블로그 관리로 돌아가기' },
  '/admin/projects': { title: '프로젝트 관리' },
  '/admin/contributions': { title: '오픈소스 기여 관리' },
  '/admin/projects/new': { title: '새 프로젝트 작성', backLink: '/admin/projects', backText: '프로젝트 목록으로 돌아가기' },
  '/admin/projects/edit': { title: '프로젝트 수정', backLink: '/admin/projects', backText: '프로젝트 관리로 돌아가기' },
  '/admin/interests': { title: '관심사 관리' },
  '/admin/experiences': { title: '경험 관리' },
  '/admin/tags': { title: '태그 관리', useHeaderHeading: true },
  '/admin/skills': { title: '기술 스택 관리' },
  '/admin/users': { title: '사용자 관리', useHeaderHeading: true },
  '/admin/users/edit': { title: '사용자 편집', backLink: '/admin/users', backText: '사용자 관리로 돌아가기' },
  '/admin/comments': { title: '댓글 관리' },
  '/admin/contacts': { title: '연락처 관리', useHeaderHeading: true },
  '/admin/logs': { title: '활동 로그' },
  '/admin/content': { title: '사이트 콘텐츠' },
  '/admin/settings': { title: '사이트 설정' },
};
