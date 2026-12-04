export default function PlantCellPreview() {
  return <div className="specimen">
    <div className="specimen-sheet">
      <div className="specimen-heading"><span>Biology / Cell structure</span><span>Visual notes</span></div>
      <h2>Inside a plant cell</h2>
      <svg viewBox="0 0 460 290" role="img" aria-labelledby="plant-cell-title plant-cell-description">
        <title id="plant-cell-title">A simplified plant cell</title>
        <desc id="plant-cell-description">An illustrative plant cell with its cell wall, nucleus, chloroplast and central vacuole labelled.</desc>
        <path d="M110 62 Q104 50 120 46 L340 46 Q357 46 361 62 L375 224 Q376 241 358 244 L113 244 Q94 244 94 224Z" fill="#d8e6ca" stroke="#78945d" strokeWidth="3" />
        <path d="M119 72 Q116 61 128 60 L330 60 Q343 60 346 74 L361 216 Q362 230 349 230 L123 230 Q109 230 109 218Z" fill="#f2f5df" stroke="#b0bf91" strokeWidth="2" />
        <path d="M192 95 Q199 79 226 84 L313 89 Q331 93 334 116 L339 185 Q338 206 316 209 L219 206 Q199 203 197 185Z" fill="#e6eff3" stroke="#b2c8d2" strokeWidth="2" />
        <ellipse cx="154" cy="160" rx="28" ry="32" fill="#e5dce9" stroke="#9a84a4" strokeWidth="2" /><circle cx="156" cy="162" r="10" fill="#ae96b8" />
        {[{ x: 153, y: 90, rotate: -20 }, { x: 150, y: 211, rotate: 12 }, { x: 344, y: 149, rotate: 82 }].map(({ x, y, rotate }) => <g key={x + y} transform={`translate(${x},${y}) rotate(${rotate})`}><ellipse rx="21" ry="10" fill="#aacb92" stroke="#6d9255" strokeWidth="1.5" />{[-9, 0, 9].map((offset) => <path key={offset} d={`M${offset} -6v12`} stroke="#6d9255" strokeWidth="2" />)}</g>)}
        <path d="M178 164h-98l-8 15H24M150 89H75l-8-24H24M278 148h109l9-20h42M330 46V25h68" fill="none" stroke="#718478" strokeWidth="1.3" />
        <g fill="#334d3f" fontSize="12" fontFamily="system-ui, sans-serif"><text x="24" y="197">Nucleus</text><text x="24" y="54">Chloroplast</text><text x="348" y="119">Central vacuole</text><text x="347" y="18">Cell wall</text></g>
        <g fill="#a8b88e">{[[188, 218], [317, 72], [128, 122], [285, 218], [187, 78], [344, 204]].map(([x, y]) => <circle key={x + y} cx={x} cy={y} r="3" />)}</g>
      </svg>
      <p className="specimen-note">A simplified illustration of visual learning. Not to scale.</p>
    </div>
  </div>;
}
