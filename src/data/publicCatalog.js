import { supabase } from "../lib/supabase";

// Public class catalog (latterup.org). Works without signing in.
// Same year and classes as the member catalog, public fields only: no seats, rosters, emails or Classroom links.
export async function loadPublicClassCatalog() {
  const { data, error } = await supabase.rpc("get_public_class_catalog");
  if (error) throw error;
  return {
    schoolYear: data?.school_year?.name || "",
    offerings: (data?.offerings || []).map(normalize),
  };
}

function normalize(row) {
  const meetings = (row.meetings || []).map((m) => ({
    dayOfWeek: m.day_of_week,
    startTime: m.start_time,
    durationMinutes: m.duration_minutes,
    timezone: m.timezone,
  }));
  return {
    id: row.id,
    courseId: row.course_id,
    title: row.title,
    description: row.description,
    syllabusUrl: null,
    introVideoUrl: row.intro_video_url,
    prerequisites: row.prerequisites,
    category: row.category,
    program: row.program,
    offeringPeriod: row.offering_period,
    startsOn: row.starts_on,
    endsOn: row.ends_on,
    fee: Number(row.fee || 0),
    baseFee: row.base_fee,
    materialsFee: row.materials_fee,
    fundedFee: row.funded_fee,
    fundedBaseFee: row.funded_base_fee,
    catalogGroup: row.catalog_group,
    minimumAge: row.minimum_age,
    maximumAge: row.maximum_age,
    ageExceptionNotes: row.age_exception_notes,
    scheduleMode: row.offering_period === "year_long" && meetings.length === 0 ? "flexible" : "scheduled",
    meetings,
    instructors: (row.instructors || []).map((i) => ({ name: i.name, role: i.role })),
    // Seats aren't public; these keep the shared components happy.
    isFull: false,
    seatsRemaining: null,
    maxEnrollment: null,
    enrolledCount: 0,
  };
}