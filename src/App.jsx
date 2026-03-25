import {
  Area,
  AreaChart,
  CartesianGrid,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts'
import './App.css'

const rawLoans = [
  { id: 1, amount: 1062000, firstEmi: '05/08/2024', years: 6, rate: 9.35 },
  { id: 2, amount: 700000, firstEmi: '05/01/2024', years: 6, rate: 12 },
  { id: 3, amount: 511000, firstEmi: '05/02/2025', years: 5, rate: 11.5 },
  { id: 4, amount: 380000, firstEmi: '05/03/2026', years: 5, rate: 11.04 },
]

const inrFormatter = new Intl.NumberFormat('en-IN', {
  style: 'currency',
  currency: 'INR',
  maximumFractionDigits: 0,
})

const numberFormatter = new Intl.NumberFormat('en-IN', {
  maximumFractionDigits: 2,
})

function parseDate(dateStr) {
  const [day, month, year] = dateStr.split('/').map(Number)
  return new Date(year, month - 1, day)
}

function addMonths(date, count) {
  const next = new Date(date)
  next.setMonth(next.getMonth() + count)
  return next
}

function formatMonthYear(date) {
  return date.toLocaleDateString('en-IN', { month: 'short', year: 'numeric' })
}

function formatDate(date) {
  return date.toLocaleDateString('en-IN')
}

function calculateLoan(loan, referenceDate = new Date()) {
  const months = loan.years * 12
  const monthlyRate = loan.rate / 12 / 100
  const emi =
    (loan.amount * monthlyRate * (1 + monthlyRate) ** months) /
    ((1 + monthlyRate) ** months - 1)

  const schedule = []
  let balance = loan.amount

  for (let month = 0; month < months; month += 1) {
    const dueDate = addMonths(parseDate(loan.firstEmi), month)
    const interest = balance * monthlyRate
    let principal = emi - interest
    let payment = emi

    if (principal > balance || month === months - 1) {
      principal = balance
      payment = principal + interest
    }

    balance = Math.max(0, balance - principal)
    schedule.push({
      index: month + 1,
      dueDate,
      payment,
      principal,
      interest,
      balance,
    })
  }

  const paidInstallments = schedule.filter((item) => item.dueDate <= referenceDate)
  const paidAmount = paidInstallments.reduce((sum, item) => sum + item.payment, 0)
  const principalPaid = paidInstallments.reduce((sum, item) => sum + item.principal, 0)
  const interestPaid = paidInstallments.reduce((sum, item) => sum + item.interest, 0)
  const remaining = Math.max(0, loan.amount - principalPaid)
  const totalPayable = schedule.reduce((sum, item) => sum + item.payment, 0)
  const totalInterest = totalPayable - loan.amount

  return {
    ...loan,
    emi,
    months,
    totalPayable,
    totalInterest,
    paidAmount,
    principalPaid,
    interestPaid,
    remaining,
    paidInstallments: paidInstallments.length,
    schedule,
    completion: (paidInstallments.length / months) * 100,
  }
}

function buildMonthlyCashflow(loans) {
  const monthlyMap = new Map()
  loans.forEach((loan) => {
    loan.schedule.forEach((item) => {
      const key = `${item.dueDate.getFullYear()}-${item.dueDate.getMonth() + 1}`
      if (!monthlyMap.has(key)) {
        monthlyMap.set(key, { label: formatMonthYear(item.dueDate), monthlyEmi: 0 })
      }
      monthlyMap.get(key).monthlyEmi += item.payment
    })
  })

  return [...monthlyMap.entries()]
    .sort(([a], [b]) => (a > b ? 1 : -1))
    .map(([, value]) => ({
      ...value,
      monthlyEmi: Math.round(value.monthlyEmi),
    }))
}

function buildOutstandingTrend(loans) {
  const trendMap = new Map()

  loans.forEach((loan) => {
    loan.schedule.forEach((item) => {
      const key = item.dueDate.toISOString().split('T')[0]
      if (!trendMap.has(key)) {
        trendMap.set(key, { date: formatMonthYear(item.dueDate), outstanding: 0 })
      }
      trendMap.get(key).outstanding += item.balance
    })
  })

  return [...trendMap.entries()]
    .sort(([a], [b]) => (a > b ? 1 : -1))
    .map(([, value]) => ({
      ...value,
      outstanding: Math.round(value.outstanding),
    }))
}

function App() {
  const loans = rawLoans.map((loan) => calculateLoan(loan))
  const cashflowData = buildMonthlyCashflow(loans)
  const outstandingData = buildOutstandingTrend(loans)

  const totals = loans.reduce(
    (acc, loan) => {
      acc.principal += loan.amount
      acc.interest += loan.totalInterest
      acc.emi += loan.emi
      acc.paid += loan.paidAmount
      acc.remaining += loan.remaining
      return acc
    },
    { principal: 0, interest: 0, emi: 0, paid: 0, remaining: 0 },
  )

  const pieData = [
    { name: 'Principal', value: Math.round(totals.principal), fill: '#7c3aed' },
    { name: 'Interest', value: Math.round(totals.interest), fill: '#22d3ee' },
  ]

  const nextInstallments = loans
    .flatMap((loan) =>
      loan.schedule
        .filter((item) => item.dueDate > new Date())
        .map((item) => ({
          loanId: loan.id,
          date: item.dueDate,
          amount: item.payment,
        })),
    )
    .sort((a, b) => a.date - b.date)
    .slice(0, 10)

  return (
    <main className="app-shell">
      <header className="hero">
        <p className="hero-badge">Loan Intelligence Dashboard</p>
        <h1>Track your loans with clarity</h1>
        <p className="hero-subtitle">
          Beautiful analytics for EMI, principal, interest, outstanding balance, and
          monthly cash flow.
        </p>
      </header>

      <section className="metrics-grid">
        <article className="metric-card">
          <span>Total Principal</span>
          <h2>{inrFormatter.format(totals.principal)}</h2>
        </article>
        <article className="metric-card">
          <span>Total Interest (Projected)</span>
          <h2>{inrFormatter.format(totals.interest)}</h2>
        </article>
        <article className="metric-card">
          <span>Combined Monthly EMI</span>
          <h2>{inrFormatter.format(totals.emi)}</h2>
        </article>
        <article className="metric-card">
          <span>Remaining Principal</span>
          <h2>{inrFormatter.format(totals.remaining)}</h2>
        </article>
      </section>

      <section className="charts-grid">
        <article className="card">
          <h3>Outstanding Balance Trend</h3>
          <ResponsiveContainer width="100%" height={260}>
            <AreaChart data={outstandingData}>
              <defs>
                <linearGradient id="outstandingGlow" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="5%" stopColor="#7c3aed" stopOpacity={0.6} />
                  <stop offset="95%" stopColor="#7c3aed" stopOpacity={0.05} />
                </linearGradient>
              </defs>
              <CartesianGrid strokeDasharray="4 4" stroke="#4b5563" opacity={0.25} />
              <XAxis dataKey="date" stroke="#94a3b8" tick={{ fontSize: 12 }} />
              <YAxis
                stroke="#94a3b8"
                tickFormatter={(value) => `${Math.round(value / 100000)}L`}
              />
              <Tooltip formatter={(value) => inrFormatter.format(value)} />
              <Area
                type="monotone"
                dataKey="outstanding"
                stroke="#8b5cf6"
                strokeWidth={2.5}
                fill="url(#outstandingGlow)"
              />
            </AreaChart>
          </ResponsiveContainer>
        </article>
        <article className="card">
          <h3>Principal vs Interest</h3>
          <ResponsiveContainer width="100%" height={260}>
            <PieChart>
              <Tooltip formatter={(value) => inrFormatter.format(value)} />
              <Pie
                data={pieData}
                cx="50%"
                cy="50%"
                innerRadius={65}
                outerRadius={95}
                paddingAngle={4}
                dataKey="value"
                nameKey="name"
              />
            </PieChart>
          </ResponsiveContainer>
          <div className="legend">
            {pieData.map((entry) => (
              <div key={entry.name}>
                <span className="dot" style={{ backgroundColor: entry.fill }} />
                {entry.name}: {inrFormatter.format(entry.value)}
              </div>
            ))}
          </div>
        </article>
      </section>

      <section className="card">
        <h3>Monthly EMI Cash Flow</h3>
        <ResponsiveContainer width="100%" height={280}>
          <AreaChart data={cashflowData}>
            <defs>
              <linearGradient id="emiGlow" x1="0" y1="0" x2="0" y2="1">
                <stop offset="5%" stopColor="#06b6d4" stopOpacity={0.5} />
                <stop offset="95%" stopColor="#06b6d4" stopOpacity={0.05} />
              </linearGradient>
            </defs>
            <CartesianGrid strokeDasharray="4 4" stroke="#4b5563" opacity={0.2} />
            <XAxis dataKey="label" stroke="#94a3b8" tick={{ fontSize: 12 }} />
            <YAxis
              stroke="#94a3b8"
              tickFormatter={(value) => `${numberFormatter.format(value / 1000)}K`}
            />
            <Tooltip formatter={(value) => inrFormatter.format(value)} />
            <Area
              type="monotone"
              dataKey="monthlyEmi"
              stroke="#22d3ee"
              strokeWidth={2.5}
              fill="url(#emiGlow)"
            />
          </AreaChart>
        </ResponsiveContainer>
      </section>

      <section className="loan-grid">
        {loans.map((loan) => (
          <article key={loan.id} className="card loan-card">
            <h3>Loan {loan.id}</h3>
            <p className="loan-meta">
              {inrFormatter.format(loan.amount)} at {loan.rate}% for {loan.years} years
            </p>
            <div className="loan-stats">
              <p>
                EMI <strong>{inrFormatter.format(loan.emi)}</strong>
              </p>
              <p>
                Paid <strong>{inrFormatter.format(loan.paidAmount)}</strong>
              </p>
              <p>
                Remaining <strong>{inrFormatter.format(loan.remaining)}</strong>
              </p>
              <p>
                First EMI <strong>{loan.firstEmi}</strong>
              </p>
            </div>
            <div className="progress-wrap">
              <div className="progress-track">
                <div
                  className="progress-bar"
                  style={{ width: `${Math.min(100, loan.completion).toFixed(1)}%` }}
                />
              </div>
              <span>{loan.completion.toFixed(1)}% completed</span>
            </div>
          </article>
        ))}
      </section>

      <section className="card">
        <h3>Upcoming Installments</h3>
        <div className="table-wrap">
          <table>
            <thead>
              <tr>
                <th>Due Date</th>
                <th>Loan</th>
                <th>Installment</th>
              </tr>
            </thead>
            <tbody>
              {nextInstallments.map((item, idx) => (
                <tr key={`${item.loanId}-${idx}`}>
                  <td data-label="Due Date">{formatDate(item.date)}</td>
                  <td data-label="Loan">Loan {item.loanId}</td>
                  <td data-label="Installment">{inrFormatter.format(item.amount)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    </main>
  )
}

export default App
