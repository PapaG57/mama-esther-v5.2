import React, { useEffect, useMemo, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import { Bar } from "react-chartjs-2";
import { BarElement, CategoryScale, Chart as ChartJS, LinearScale, Tooltip } from "chart.js";
import Navbar from "../components/Navbar";
import { donationService } from "../api/services";
import "../styles/components/Transparency.css";

ChartJS.register(BarElement, CategoryScale, LinearScale, Tooltip);
const MONTHS = ["Jan", "Fév", "Mar", "Avr", "Mai", "Juin", "Juil", "Août", "Sept", "Oct", "Nov", "Déc"];
const parisYearNow = () => Number(new Intl.DateTimeFormat("en", { timeZone: "Europe/Paris", year: "numeric" }).format(new Date()));
const euros = (n) => `${(Number(n) || 0).toLocaleString("fr-FR", { minimumFractionDigits: 2, maximumFractionDigits: 2 })} €`;

export default function Transparency() {
  const { year: rawYear } = useParams();
  const navigate = useNavigate();
  const parisYear = parisYearNow();
  const validYear = /^\d{4}$/.test(rawYear || "") && Number(rawYear) >= 1900 && Number(rawYear) <= 9999;
  const year = validYear ? Number(rawYear) : parisYear;
  const [years, setYears] = useState([year]);
  const [summary, setSummary] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(false);

  useEffect(() => {
    if (!validYear) navigate(`/transparence/${parisYear}`, { replace: true });
  }, [validYear, parisYear, navigate]);
  useEffect(() => {
    let active = true;
    donationService.getYears().then(({ data }) => {
      const returnedYears = Array.isArray(data?.years)
        ? data.years.map(Number).filter((item) => Number.isInteger(item) && item >= 1900 && item <= 9999)
        : [];
      if (active) setYears([...new Set([2025, year, parisYear, ...returnedYears])].sort((a, b) => b - a));
    }).catch(() => { if (active) setYears([...new Set([2025, year, parisYear])].sort((a, b) => b - a)); });
    return () => { active = false; };
  }, [year, parisYear]);
  useEffect(() => {
    let active = true;
    setLoading(true);
    setError(false);
    donationService.getSummary(year).then(({ data }) => {
      if (active) setSummary(data || null);
    }).catch(() => {
      if (active) { setSummary(null); setError(true); }
    }).finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [year]);

  const monthly = useMemo(() => {
    const rows = Array.isArray(summary?.donsParMois) ? summary.donsParMois : [];
    return MONTHS.map((_, i) => Number(typeof rows[i] === "number" ? rows[i] : rows[i]?.total) || 0);
  }, [summary]);
  const chartData = { labels: MONTHS, datasets: [{ label: "Dons reçus (€)", data: monthly, backgroundColor: "rgba(0,122,94,.82)", hoverBackgroundColor: "#fcd116", borderRadius: 6 }] };
  const chartOptions = { responsive: true, maintainAspectRatio: false, plugins: { legend: { display: false } }, scales: { y: { beginAtZero: true } } };
  // Allow-list the fields rendered publicly; never display donor identity or comments.
  const donations = (Array.isArray(summary?.donations) ? summary.donations : []).slice(0, 10).map((d, i) => ({
    id: d.id ?? `don-${i}`, amount: Number(d.montant) || 0, date: d.date || null, source: d.source || null,
  }));
  const total = Number(summary?.total) || 0;
  const totals = [
    ["Total des dons reçus", total],
    ["Total brut versé", summary?.grossTotal == null ? total : summary.grossTotal],
    ["Contributions facultatives HelloAsso", summary?.platformContributionsTotal],
    ["Frais", summary?.feesTotal],
    ["Net perçu par l’association", summary?.netTotal == null ? total : summary.netTotal],
  ];

  return (
    <div className="v2-layout transparency-page">
      <Navbar hideDonate={false} />
      <main className="v2-container transparency-container">
        <header className="transparency-header">
          <span className="v2-subtitle">Transparence &amp; confiance</span>
          <h1>Bilan annuel {year}</h1>
          <p>Ce bilan respecte le RGPD. Les données sont agrégées ; la liste n’affiche que le montant, la date et la source des dons.</p>
        </header>
        <div className="transparency-toolbar">
          <button className="v2-btn v2-btn-outline-green" onClick={() => navigate("/don")}>Retour à la zone de dons</button>
          <label htmlFor="transparency-year">Année du bilan</label>
          <select id="transparency-year" value={year} onChange={(event) => navigate(`/transparence/${event.target.value}`)}>
            {years.map((item) => <option key={item} value={item}>{item}</option>)}
          </select>
          <button className="v2-btn v2-btn-outline-green" type="button" disabled>Rapport Annuel PDF — bientôt disponible</button>
        </div>
        {loading && <p className="transparency-notice" role="status">Chargement du bilan…</p>}
        {error && <p className="transparency-notice" role="status">Le bilan n’est pas disponible pour le moment.</p>}
        <section className="transparency-totals" aria-label={`Totaux de l'année ${year}`}>
          {totals.map(([label, value], index) => (
            <article className={`transparency-total-card${index === 0 ? " transparency-total-primary" : ""}`} key={label}>
              <span>{label}</span><strong>{euros(value)}</strong>
            </article>
          ))}
          <article className="transparency-total-card">
            <span>Nombre de dons</span>
            <strong>{(Number(summary?.donationsCount) || 0).toLocaleString("fr-FR")}</strong>
            <small>Il s’agit du nombre de dons, pas de personnes distinctes.</small>
          </article>
        </section>
        <section className="transparency-panel">
          <h2>Répartition mensuelle</h2>
          <div className="transparency-chart"><Bar data={chartData} options={chartOptions} /></div>
        </section>
        <section className="transparency-panel">
          <h2>Dons de l’année</h2>
          {donations.length ? (
            <div className="transparency-table-wrap">
              <table className="transparency-table">
                <thead><tr><th>Montant</th><th>Date</th><th>Source</th></tr></thead>
                <tbody>{donations.map((item) => (
                  <tr key={item.id}>
                    <td>{euros(item.amount)}</td>
                    <td>{item.date ? new Date(item.date).toLocaleDateString("fr-FR") : "—"}</td>
                    <td>{item.source || "—"}</td>
                  </tr>
                ))}</tbody>
              </table>
              <p className="transparency-list-note">Dix dons les plus récents au maximum.</p>
            </div>
          ) : <p className="transparency-notice">{Number(summary?.donationsCount) === 0 ? "Aucun don enregistré pour cette année." : "Aucun détail anonymisé n’est disponible pour cette année."}</p>}
        </section>
      </main>
    </div>
  );
}
