const P = {
  home: 'M3 11 12 3l9 8v10h-6v-6H9v6H3z', users: 'M16 19v-1a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v1M9 10a3.5 3.5 0 1 0 0-7 3.5 3.5 0 0 0 0 7M22 19v-1a4 4 0 0 0-3-3.9M16 3.1a3.5 3.5 0 0 1 0 6.8',
  shelf: 'M4 4v16M8 4v16M12 7v13M15.5 6l4 14M2 20h20', user: 'M12 12a4.5 4.5 0 1 0 0-9 4.5 4.5 0 0 0 0 9M4 21a8 8 0 0 1 16 0',
  search: 'M11 18a7 7 0 1 0 0-14 7 7 0 0 0 0 14M21 21l-5-5', bell: 'M6 16V11a6 6 0 1 1 12 0v5l2 2H4zM10 21h4', back: 'M15 5l-7 7 7 7',
  heart: 'M12 20s-8-4.9-8-11a4.5 4.5 0 0 1 8-2.8A4.5 4.5 0 0 1 20 9c0 6.100-8 11-8 11z', comment: 'M21 12a8 8 0 0 1-11.500 7.200L3 21l1.800-6.500A8 8 0 1 1 21 12z',
  repost: 'M17 2l4 4-4 4M3 12V8a2 2 0 0 1 2-2h16M7 22l-4-4 4-4M21 12v4a2 2 0 0 1-2 2H3', share: 'M18 8a3 3 0 1 0-3-3M6 15a3 3 0 1 0 0-6 3 3 0 0 0 0 6M18 22a3 3 0 1 0 0-6 3 3 0 0 0 0 6M8.600 13.500l6.800 4M15.400 6.500l-6.800 4',
  more: 'M5 12h.01M12 12h.01M19 12h.01', plus: 'M12 5v14M5 12h14', close: 'M6 6l12 12M18 6 6 18', camera: 'M3 8h4l2-3h6l2 3h4v12H3zM12 17a4 4 0 1 0 0-8 4 4 0 0 0 0 8',
  book: 'M12 6C10 4 6 4 3 5v14c3-1 7-1 9 1 2-2 6-2 9-1V5c-3-1-7-1-9 1zM12 6v14', check: 'M4 12l5 5L20 6', gear: 'M12 15a3 3 0 1 0 0-6 3 3 0 0 0 0 6M19 12l2-1-1-3-2.200.3-1.600-1.600L16.500 4l-3-1-1.500 2-1.500-2-3 1 .3 2.700-1.600 1.600L4 8l-1 3 2 1-2 1 1 3 2.200-.3 1.600 1.600-.3 2.700 3 1 1.500-2 1.500 2 3-1-.3-2.700 1.600-1.600L20 16l1-3z',
  bookmark: 'M6 3h12v18l-6-4.5L6 21z', edit: 'M4 20h4L19 9l-4-4L4 16zM13.5 6.5l4 4',
  lock: 'M5 11h14v10H5zM8 11V7a4 4 0 0 1 8 0v4', send: 'M3 11l18-8-8 18-2-8z', trophy: 'M8 4h8v6a4 4 0 0 1-8 0zM8 6H4a4 4 0 0 0 4 5M16 6h4a4 4 0 0 1-4 5M12 14v4M8 21h8', warn: 'M12 3 2 20h20zM12 10v4M12 17h.01',
};
export const Icon = ({ name, size = 22, fill = false }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill={fill ? 'currentColor' : 'none'} stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d={P[name] || P.book} /></svg>
);
