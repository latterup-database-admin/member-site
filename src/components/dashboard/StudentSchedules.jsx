import { useEffect, useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { CalendarClock, Printer } from 'lucide-react'
import DashboardCard from './DashboardCard'
import ClassInfoDialog from '../classes/ClassInfoDialog'
import { SchedulePrintOverlay } from '../../pages/SchedulePrintPage'
import { loadClassPlans } from '../../data/classPlans'
import { periodLabel } from '../../data/classes'
import WeeklySchedule, {
  ClassListTable,
  defaultTerm,
  inTerm,
  periodsOverlap,
  termsFor,
} from '../classes/WeeklySchedule'

// Registered classes only (no planned or waitlisted classes).
export default function StudentSchedules() {
  const [students, setStudents] = useState(null)
  const [yearName, setYearName] = useState('')
  const [calendar, setCalendar] = useState([])
  const [studentId, setStudentId] = useState(null)
  const [term, setTerm] = useState(null)
  const [error, setError] = useState('')
  const [printing, setPrinting] = useState(false)
  const [selected, setSelected] = useState(null)

  useEffect(() => {
    let active = true
    loadClassPlans(null, { currentYear: true })
      .then((data) => {
        if (!active) return
        const list = data?.students ?? []
        setStudents(list)
        setYearName(data?.school_year?.name ?? '')
        setCalendar(data?.calendar_periods ?? [])
        setStudentId(list.find((s) => s.enrolled.length)?.id ?? list[0]?.id ?? null)
      })
      .catch((e) => active && setError(e.message))
    return () => {
      active = false
    }
  }, [])

  const student = students?.find((s) => s.id === studentId)
  const classes = useMemo(
    () => (student?.enrolled ?? []).map((c) => ({ ...c, kind: 'enrolled' })),
    [student],
  )
  const terms = useMemo(() => termsFor(classes, student?.member_type), [classes, student])
  // Default: the first term that hasn't ended (same rule as the printable schedule).
  const activeTerm = terms.includes(term) ? term : defaultTerm(terms, classes, yearName, calendar, student?.member_type)

  return (
    <DashboardCard>
      <div className="flex items-center justify-between gap-3 border-b border-brand-sand/25 p-5 sm:p-6">
        <div>
          <p className="text-xs font-extrabold uppercase tracking-[0.17em] text-brand-sky">My family</p>
          <h2 className="brand-title mt-1 text-2xl text-brand-navy">Student schedules</h2>
        </div>
        <CalendarClock className="text-brand-gold" />
      </div>

      <div className="p-5 sm:p-6">
        {error && <p className="text-sm font-semibold text-red-700">{error}</p>}
        {!error && students === null && <p className="text-sm text-brand-taupe">Loading…</p>}
        {students?.length === 0 && (
          <p className="text-sm text-brand-taupe">There are no Junior or Youth students on your account.</p>
        )}

        {student && (
          <>
            {/* Student tabs */}
            {students.length > 1 && (
              <div className="flex flex-wrap gap-2">
                {students.map((s) => (
                  <button
                    key={s.id}
                    type="button"
                    onClick={() => { setStudentId(s.id); setTerm(null) }}
                    className={`rounded-full px-4 py-1.5 text-sm font-semibold transition-colors ${
                      s.id === studentId
                        ? 'bg-brand-navy text-white'
                        : 'bg-white text-brand-navy ring-1 ring-brand-sand hover:bg-brand-sand/20'
                    }`}
                  >
                    {s.is_self ? 'Me' : s.first_name}
                    <span
                      className={`ml-2 rounded-full px-1.5 py-0.5 text-[10px] font-extrabold uppercase ${
                        s.member_type === 'junior' ? 'bg-brand-junior/15 text-[#aa413e]' : 'bg-brand-sky/25 text-brand-navy'
                      }`}
                    >
                      {s.member_type}
                    </span>
                  </button>
                ))}
              </div>
            )}

            {classes.length === 0 ? (
              <p className="mt-4 text-sm text-brand-taupe">
                {student.first_name} isn't registered for any classes this school year yet.{' '}
                <Link to="/classes" className="font-semibold text-brand-navy underline">Browse classes</Link>
              </p>
            ) : (
              <>
                <div className="mt-4 flex justify-end">
                  <button
                    type="button"
                    onClick={() => setPrinting(true)}
                    className="btn-secondary inline-flex items-center gap-2 !px-3 !py-1.5 text-sm"
                  >
                    <Printer size={15} /> Print / Save PDF
                  </button>
                </div>

                {/* Term tabs */}
                {terms.length > 1 && (
                  <div className="mt-4 flex flex-wrap gap-1 rounded-lg bg-brand-sand/15 p-1 sm:inline-flex">
                    {terms.map((t) => (
                      <button
                        key={t}
                        type="button"
                        onClick={() => setTerm(t)}
                        className={`rounded-md px-3 py-1 text-sm font-semibold ${
                          t === activeTerm ? 'bg-white text-brand-navy shadow-sm' : 'text-brand-taupe hover:text-brand-navy'
                        }`}
                      >
                        {periodLabel(t)}
                      </button>
                    ))}
                  </div>
                )}

                <WeeklySchedule classes={classes.filter((c) => inTerm(c, activeTerm))} onSelect={setSelected} />

                {/* Classes in the term being shown */}
                <div className="mt-5">
                  <ClassListTable classes={classes} show={(p) => periodsOverlap(p, activeTerm)} onSelect={setSelected} />
                </div>
              </>
            )}
          </>
        )}
      </div>
      <ClassInfoDialog item={selected} allClasses={classes} onClose={() => setSelected(null)} showIntroVideo={false} />
      {printing && student && (
        <SchedulePrintOverlay studentId={student.id} onClose={() => setPrinting(false)} />
      )}
    </DashboardCard>
  )
}