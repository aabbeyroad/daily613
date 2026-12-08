// 주간 시간표 블록 색. 크림 바탕·초록 테마에 맞춘 낮은 채도.
// 블록은 값 뒤에 투명도를 붙여 쓰므로 6자리 hex 여야 한다
export const BLOCK_COLORS = [
  { name: '테라코타', value: '#B4604C', legacy: '#EF4444' },
  { name: '캐러멜',   value: '#B9773C', legacy: '#F97316' },
  { name: '겨자',     value: '#A68A34', legacy: '#EAB308' },
  { name: '올리브',   value: '#6B8A4A', legacy: '#22C55E' },
  { name: '청회색',   value: '#4A7396', legacy: '#3B82F6' },
  { name: '자두',     value: '#7B6590', legacy: '#A855F7' },
  { name: '장미',     value: '#B36C7E', legacy: '#EC4899' },
  { name: '청록',     value: '#2F7F7A', legacy: '#14B8A6' },
];

const BY_LEGACY = new Map(BLOCK_COLORS.map(c => [c.legacy, c.value]));

/** 예전 원색으로 저장된 블록을 새 색으로 보여준다. 저장된 값은 바꾸지 않는다 */
export const blockColor = (stored: string) => BY_LEGACY.get(stored.toUpperCase()) ?? stored;
