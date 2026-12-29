import React, { useEffect, useState } from "react";
import "../styles/components/DonationCounterV2.css";
import { Bar } from "react-chartjs-2";
import { FontAwesomeIcon } from "@fortawesome/react-fontawesome";
import { faFilePdf, faCheckCircle, faArrowRight, faChevronDown, faChevronUp } from "@fortawesome/free-solid-svg-icons";
import { useNavigate } from "react-router-dom";
import {
  Chart as ChartJS,
  BarElement,
  CategoryScale,
  LinearScale,
  Tooltip,
  Legend,
} from "chart.js";
import { useTranslation } from "react-i18next";
import { donationService } from "../api/services";

ChartJS.register(BarElement, CategoryScale, LinearScale, Tooltip, Legend);

const DonationCounter = () => {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const parisYear = Number(new Intl.DateTimeFormat("en", {
    timeZone: "Europe/Paris", year: "numeric",
  }).format(new Date()));
  const [selectedYear, setSelectedYear] = useState(parisYear);
  const [availableYears, setAvailableYears] = useState([parisYear]);
  const [cumulTotal, setCumulTotal] = useState(0);
  const [anneeTotal, setAnneeTotal] = useState(0);
  const [donationCount, setDonationCount] = useState(0);
  const [mensuelData, setMensuelData] = useState(new Array(12).fill(0));
  const [showDetails, setShowDetails] = useState(false);
  const [showSummary, setShowSummary] = useState(false);

  useEffect(() => {
    const fetchYearsAndTotal = async () => {
      try {
        const [countRes, yearsRes] = await Promise.all([
          donationService.getCount(),
          donationService.getYears(),
        ]);
        setCumulTotal(countRes.data.total || 0);
        const years = yearsRes.data.years || [parisYear];
        setAvailableYears(years);
        setSelectedYear((currentYear) => years.includes(currentYear) ? currentYear : (years[0] || parisYear));
      } catch (err) {
        console.error("Erreur lors du chargement des années de dons :", err);
      }
    };
    fetchYearsAndTotal();
  }, [parisYear]);

  useEffect(() => {
    let active = true;
    const fetchYear = async () => {
      try {
        const [annualRes, monthlyRes] = await Promise.all([
          donationService.getAnnual(selectedYear),
          donationService.getMonthly(selectedYear),
        ]);
        if (!active) return;
        setAnneeTotal(annualRes.data.total || 0);
        setDonationCount(annualRes.data.donationCount || 0);
        const monthly = monthlyRes.data.donsParMois || [];
        setMensuelData(Array.from({ length: 12 }, (_, index) => Number(monthly[index]?.total) || 0));
      } catch (err) {
        console.error("Erreur lors de la récupération du bilan annuel des dons :", err);
        if (active) {
          setAnneeTotal(0);
          setDonationCount(0);
          setMensuelData(new Array(12).fill(0));
        }
      }
    };
    fetchYear();
    return () => { active = false; };
  }, [selectedYear]);

  const chartData = {
    labels: ["Jan", "Fév", "Mar", "Avr", "Mai", "Juin", "Juil", "Août", "Sept", "Oct", "Nov", "Déc"],
    datasets: [
      {
        label: t("donationCounter.monthlyLabel"),
        data: mensuelData,
        backgroundColor: "rgba(0, 122, 94, 0.8)", // Vert Mama Esther
        hoverBackgroundColor: "#fcd116",
        borderRadius: 6,
        barThickness: 'flex',
        maxBarThickness: 30
      },
    ],
  };

  const chartOptions = {
    responsive: true,
    maintainAspectRatio: false,
    plugins: {
      legend: { display: false },
      tooltip: {
        backgroundColor: "#1a1a1a",
        padding: 12,
        cornerRadius: 8,
        displayColors: false
      }
    },
    scales: {
      y: {
        beginAtZero: true,
        ticks: { color: "#666", font: { size: 10, weight: 'bold' } },
        grid: { color: "rgba(0, 0, 0, 0.05)", drawBorder: false },
      },
      x: {
        ticks: { color: "#333", font: { size: 10, weight: 'bold' } },
        grid: { display: false },
      },
    },
  };

  return (
    <section className="v2-impact-section">
      <div className="v2-container">
        <div className="v2-impact-card">
          
          <div className="v2-impact-header">
            <span className="v2-impact-badge">
              <FontAwesomeIcon icon={faCheckCircle} />
              {t("donationCounter.impactVerified")}
            </span>
          </div>

          <div className="v2-impact-main">
            <span className="v2-impact-label">{t("donationCounter.cumulatedSupport")}</span>
            <span className="v2-impact-number small">
              {cumulTotal.toLocaleString()} €
            </span>
            <p className="v2-impact-subtext">{t("donationCounter.quote")}</p>
          </div>

          <div className="v2-impact-grid">
            <div className="v2-stat-item">
              <span className="v2-stat-value">{anneeTotal.toLocaleString()} €</span>
              <span className="v2-stat-label">{t("donationCounter.harvestedIn", { year: selectedYear })}</span>
            </div>
            <div className="v2-stat-item">
              <span className="v2-stat-value" style={{color: "var(--color-yellow)"}}>{donationCount.toLocaleString()}</span>
              <span className="v2-stat-label">{t("donationCounter.engagedDonors")}</span>
            </div>
          </div>

          <div className="v2-impact-year-selector">
            <label htmlFor="donation-report-year">{t("donationCounter.selectYear")}</label>
            <select
              id="donation-report-year"
              value={selectedYear}
              onChange={(event) => setSelectedYear(Number(event.target.value))}
            >
              {availableYears.map((year) => <option key={year} value={year}>{year}</option>)}
            </select>
            <button className="v2-btn-details" onClick={() => setShowSummary(true)}>
              {t("donationCounter.anonymousSummary")}
            </button>
          </div>

          <div className="v2-impact-toggle">
            <button className="v2-btn-details" onClick={() => setShowDetails(!showDetails)}>
              <FontAwesomeIcon icon={showDetails ? faChevronUp : faChevronDown} style={{marginRight: '10px'}} />
              {showDetails ? t("donationCounter.hideDetails") : t("donationCounter.showDetails")}
            </button>
          </div>

          {showDetails && (
            <div className="v2-impact-details-reveal">
              <div className="v2-impact-chart" style={{background: '#fff', borderRadius: '20px', padding: '20px'}}>
                <Bar data={chartData} options={chartOptions} />
              </div>
              <div className="v2-impact-actions">
                <button className="v2-btn-pdf" onClick={() => window.open(`${import.meta.env.VITE_API_URL || 'http://localhost:5000/api'}/donations/mois/pdf`, "_blank")}>
                  <FontAwesomeIcon icon={faFilePdf} style={{color: "#ce1126"}} />
                  {t("donationCounter.annualReport")}
                </button>
                <button className="v2-btn-pdf" style={{marginLeft: '15px'}} onClick={() => navigate('/actualities')}>
                  <FontAwesomeIcon icon={faFilePdf} style={{color: "#007a5e"}} />
                  {t("donationCounter.lastNewsletter")}
                </button>
              </div>
            </div>
          )}

          <div className="v2-impact-footer-simple">
            <button className="v2-btn v2-btn-primary" onClick={() => navigate('/don')}>
              {t("donationCounter.supportBtn")}
              <FontAwesomeIcon icon={faArrowRight} style={{ marginLeft: "15px" }} />
            </button>
          </div>

          {showSummary && (
            <div className="v2-anonymous-summary" role="presentation" onMouseDown={(event) => {
              if (event.target === event.currentTarget) setShowSummary(false);
            }}>
              <section
                className="v2-anonymous-summary-card"
                role="dialog"
                aria-modal="true"
                aria-labelledby="anonymous-summary-title"
              >
                <h3 id="anonymous-summary-title">{t("donationCounter.summaryTitle", { year: selectedYear })}</h3>
                <p>{t("donationCounter.summaryPrivacy")}</p>
                <div className="v2-anonymous-summary-stats">
                  <div className="v2-anonymous-summary-stat">
                    <strong>{anneeTotal.toLocaleString()} €</strong>
                    <span>{t("donationCounter.summaryTotal")}</span>
                  </div>
                  <div className="v2-anonymous-summary-stat">
                    <strong>{donationCount.toLocaleString()}</strong>
                    <span>{t("donationCounter.summaryCount")}</span>
                  </div>
                </div>
                <button className="v2-btn v2-btn-primary" onClick={() => setShowSummary(false)}>
                  {t("donationCounter.closeSummary")}
                </button>
              </section>
            </div>
          )}

        </div>
      </div>
    </section>
  );
};

export default DonationCounter;
