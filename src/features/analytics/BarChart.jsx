/** A round axis step that gives about four gridlines, in whole applications. */
export function axisTicks(max) {
  const rough = Math.max(1, max) / 4;
  const power = 10 ** Math.floor(Math.log10(rough));
  const step = Math.max(1, [1, 2, 5, 10].map((unit) => unit * power).find((unit) => unit >= rough));
  const count = Math.ceil(Math.max(1, max) / step);
  return Array.from({ length: count + 1 }, (_, index) => index * step);
}

/**
 * A stacked (or, with one series, plain) bar chart in HTML and CSS. Colours are
 * CSS variables, so themes apply without any JavaScript.
 *
 * `series` is ordered bottom to top: [{ key, label, color }]. Screen readers get
 * the same numbers as a table.
 */
export default function BarChart({ caption, unit, data, series, height = 180 }) {
  const totals = data.map((row) => series.reduce((sum, item) => sum + row[item.key], 0));
  const ticks = axisTicks(Math.max(0, ...totals));
  const top = ticks[ticks.length - 1];

  return (
    <div className="bar-chart" data-dense={data.length > 8 || undefined}>
      <div className="bar-chart__plot" style={{ height }} aria-hidden="true">
        {ticks.map((tick) => (
          <div key={tick} className="bar-chart__tick" style={{ bottom: `${(tick / top) * 100}%` }}><span>{tick}</span></div>
        ))}
        <div className="bar-chart__columns">
          {data.map((row, index) => (
            // Focusable by tap or click, so touch screens can open the details too.
            <div key={row.label} className="bar-chart__column" tabIndex={-1}>
              <div className="bar-chart__stack" style={{ height: `${(totals[index] / top) * 100}%` }}>
                {[...series].reverse().map((item) => row[item.key] > 0 && (
                  <div key={item.key} className="bar-chart__bar" style={{ flexGrow: row[item.key], background: item.color }} />
                ))}
              </div>
              <span className="bar-chart__label">{row.label}</span>
              <div className="bar-chart__tip">
                <strong>{row.label}</strong>
                {series.map((item) => (
                  <span key={item.key} className="bar-chart__tip-row">
                    <span className="chart-legend__swatch" style={{ background: item.color }} />
                    {item.label}<b>{row[item.key]}</b>
                  </span>
                ))}
              </div>
            </div>
          ))}
        </div>
      </div>
      <table className="sr-only">
        <caption>{caption}</caption>
        <thead><tr><th scope="col">{unit}</th>{series.map((item) => <th key={item.key} scope="col">{item.label}</th>)}</tr></thead>
        <tbody>
          {data.map((row) => (
            <tr key={row.label}><th scope="row">{row.label}</th>{series.map((item) => <td key={item.key}>{row[item.key]}</td>)}</tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
