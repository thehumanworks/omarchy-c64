// A 24px desktop icon set. All coordinates land on the same pixel grid.
const sprites = {
  terminal: `
 <path fill="#101224" d="M2 3h20v1h1v16h-1v1H2v-1H1V4h1z"/>
 <path fill="#bcd6fa" d="M2 4h20v15H2z"/><path fill="white" d="M2 4h20v1H3v14H2z"/>
 <path fill="#7188b5" d="M2 19h20v1H2zM21 5h1v14h-1z"/>
 <path fill="#132534" d="M4 6h16v11H4z"/><path fill="#55ffb0" d="M6 8h2v1h1v1h1v1h1v1h-1v1H9v1H8v1H6v-2h2v-1h1v-1H8v-1H6zm6 5h5v2h-5z"/>`,
  files: `
 <path fill="#12162d" d="M2 4h8v1h2v1h10v1h1v13h-1v1H2v-1H1V5h1z"/>
 <path fill="#4485d5" d="M2 5h8v1h1v1h11v12H2z"/>
 <path fill="#97dcff" d="M2 5h8v1H2zm0 1h1v6H2zM11 7h11v1H11z"/>
 <path fill="#ecefff" d="M4 8h14v2h2v8H4z"/>
 <path fill="#5a8fc6" d="M4 10h8V9h9v10H3v-8h1z"/>
 <path fill="#7ecbff" d="M3 12h9v-1h10v8H3z"/>
 <path fill="#dcf4ff" d="M2 11h10v1H3v7H2zm10-1h10v1H12z"/>
 <path fill="#3467c2" d="M3 19h19v1H3zm17-7h2v7h-2z"/>
 <path fill="#4598dc" d="M4 16h5v1H4zm0 2h3v1H4z"/>`,
  shortcuts: `
 <path fill="#1a1429" d="M2 5h20v1h1v13h-1v1H2v-1H1V6h1z"/>
 <path fill="#a48cc9" d="M2 6h20v13H2z"/>
 <path fill="#f9dfec" d="M2 6h20v1H3v10H2z"/>
 <path fill="#4d3b79" d="M3 7h18v10H3z"/>
 <path fill="#fef1ce" d="M4 8h2v2H4zm3 0h2v2H7zm3 0h2v2h-2zm3 0h2v2h-2zm3 0h4v2h-4zM4 11h4v2H4zm5 0h2v2H9zm3 0h2v2h-2zm3 0h2v2h-2zM4 14h2v2H4zm3 0h9v2H7zm10 0h3v2h-3z"/>
 <path fill="#fe799f" d="M18 11h2v2h-2z"/>
 <path fill="#634c9a" d="M3 18h19v1H3z"/>`,
  about: `
 <path fill="#131733" d="M9 1h6v1h3v2h2v2h2v3h1v6h-1v3h-2v2h-2v2h-3v1H9v-1H6v-2H4v-2H2v-3H1V9h1V6h2V4h2V2h3z"/>
 <path fill="#5041ab" d="M9 2h6v1h3v2h2v2h1v2h1v6h-1v2h-1v2h-2v2h-3v1H9v-1H6v-2H4v-2H3v-2H2V9h1V7h1V5h2V3h3z"/>
 <path fill="#877cff" d="M9 2h6v1h2v1h1v2h2v3h1v5h-1v2h-2v2h-2v2H7v-1H5v-2H3v-2H2V9h1V7h1V5h2V3h3z"/>
 <path fill="#e6e1ff" d="M3 9h1V7h1V5h2V4h2V3h4v1H9v1H7v1H6v2H5v3H3z"/>
 <path fill="#fff8d6" d="M11 5h3v3h-3zm-2 5h5v6h2v2H9v-2h2v-4H9z"/>`,
  manual: `
 <path fill="#1a1529" d="M5 2h15v1h1v16h-1v2H4v-1H3V4h1V3h1z"/>
 <path fill="#ab5226" d="M4 4h16v15H4z"/><path fill="#ffc956" d="M5 3h15v13H5z"/>
 <path fill="#ffe89b" d="M5 3h15v1H5zM4 4h1v12H4z"/>
 <path fill="#db762a" d="M6 4h2v12H6zM10 6h8v1h-8zm0 2h6v1h-6z"/>
 <path fill="#fffade" d="M5 17h14v3H5z"/><path fill="#c39670" d="M6 18h13v1H6z"/>
 <path fill="#e94958" d="M14 17h3v6h-1v-1h-1v1h-1z"/>`,
  install: `
 <path fill="#19132e" d="M2 2h17v1h1v1h1v1h1v17H2z"/>
 <path fill="#f678ad" d="M3 3h15v1h1v1h1v1h1v15H3z"/>
 <path fill="#ffaaca" d="M3 3h1v17H3zM4 3h14v1H4z"/><path fill="#b53776" d="M20 6h1v15H4v-1h16zM6 3h12v7H6z"/>
 <path fill="#dfe8f5" d="M7 3h10v6H7z"/><path fill="#363463" d="M14 4h2v4h-2z"/>
 <path fill="#fff4d9" d="M6 12h12v9H6z"/><path fill="#9697bd" d="M7 14h10v1H7zm0 2h9v1H7z"/>
 <path fill="#ffbf49" d="M6 19h12v2H6z"/>`,
  themes: `
 <path fill="#1a1129" d="M9 2h7v1h3v2h2v2h1v3h-1v2h-2v1h-4v2h2v2h1v3h-2v2H8v-1H5v-2H3v-2H2V9h1V7h1V5h2V4h1V3h2z"/>
 <path fill="#e2bdff" d="M9 3h7v1h3v2h1v1h1v3h-1v1h-2v1h-4v1h-1v2h1v1h2v2h1v1h-2v2H8v-1H6v-2H4v-2H3V9h1V7h2V5h2V4h1z"/>
 <path fill="#fff6fe" d="M9 3h7v1H9zM4 8h1v2H4zm1-2h2v2H5zm2-1h2v1H7z"/>
 <path fill="#ff476d" d="M11 5h3v3h-3z"/><path fill="#ffcb39" d="M6 8h3v3H6z"/>
 <path fill="#23cb95" d="M5 13h4v3H5z"/><path fill="#426dff" d="M10 17h3v3h-3z"/><path fill="#531979" d="M16 7h3v2h-3z"/>`,
  links: `
 <path fill="#11152d" d="M9 1h6v1h3v2h2v2h2v3h1v6h-1v3h-2v2h-2v2h-3v1H9v-1H6v-2H4v-2H2v-3H1V9h1V6h2V4h2V2h3z"/>
 <path fill="#4699ff" d="M9 2h6v1h3v2h2v2h1v2h1v6h-1v2h-2v2h-2v2h-2v1H9v-1H7v-2H5v-2H3v-2H2V9h1V7h2V5h2V3h2z"/>
 <path fill="#2349b5" d="M19 7h2v2h1v6h-1v2h-2v2h-2v2h-2v1H9v-1H7v-2h8v-2h2v-2h2z"/>
 <path fill="#72f6ad" d="M3 8h3V5h2V4h6v2h-3v2H9v2H7v2H5v-2H3zm4 4h5v2h3v2h-2v2h-2v2H9v-4H7zm10-7h2v2h2v4h-4V9h-2V7h2z"/>
 <path fill="#daffff" d="M8 3h4v1H8zM6 4h2v2H6zM4 6h2v2H4zM3 8h1v3H3z"/>`,
};
export function sprite(name) {
  return `<svg aria-hidden="true" viewBox="0 0 24 24" shape-rendering="crispEdges">${sprites[name]}</svg>`;
}
