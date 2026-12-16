import { useEffect, useState } from "react";
import { CheckCircle2, Mail } from "lucide-react";
import { supabase } from "../../lib/supabase";

// Account & Family → Email: how often bell notifications are also emailed to your latterup.org account.
const OPTIONS = [
  ["instant", "Right away", "An email each time something new comes in."],
  ["digest", "Once a day", "One summary each morning (about 7 AM Central) of anything you haven't read."],
  ["off", "Only time-sensitive", "Just the ones with a deadline, like a waitlist seat offer."],
];

export default function EmailSettingsCard() {
  const [data, setData] = useState(null);
  const [state, setState] = useState({ saving: false, error: "", saved: false });
  const [test, setTest] = useState("");

  useEffect(() => {
    supabase.rpc("get_my_email_settings").then(({ data: d, error }) => (error ? setState((s) => ({ ...s, error: error.message })) : setData(d)));
  }, []);

  async function choose(frequency) {
    const prev = data.frequency;
    setData((d) => ({ ...d, frequency }));
    setState({ saving: true, error: "", saved: false });
    const { error } = await supabase.rpc("set_my_email_settings", { p_frequency: frequency });
    if (error) {
      setData((d) => ({ ...d, frequency: prev }));
      return setState({ saving: false, error: error.message, saved: false });
    }
    setState({ saving: false, error: "", saved: true });
  }

  async function sendTest() {
    setTest("sending");
    const { data: to, error } = await supabase.rpc("send_me_test_email");
    setTest(error ? `error:${error.message}` : `sent:${to}`);
  }

  if (!data) return null;

  return (
    <section className="rounded-2xl border border-brand-sand/45 bg-white p-5 shadow-sm">
      <h2 className="text-lg font-extrabold text-brand-navy">Email</h2>
      <p className="-mt-0.5 mb-1 text-sm text-brand-taupe">
        {data.email ? <>Notifications from the bell are also emailed to <span className="font-semibold text-brand-navy">{data.email}</span>.</> : "You don't have a Latter UP email on file yet."}
      </p>
      <fieldset className="mt-3 space-y-2" disabled={state.saving || !data.email}>
        <legend className="sr-only">How often to email me</legend>
        {OPTIONS.map(([value, label, help]) => (
          <label key={value} className="flex cursor-pointer items-start gap-3 rounded-xl border border-brand-sand/40 px-3 py-2.5 text-sm hover:bg-brand-sand/10">
            <input type="radio" name="email-frequency" className="mt-0.5" checked={data.frequency === value} onChange={() => choose(value)} />
            <span>
              <span className="block font-bold text-brand-navy">{label}</span>
              <span className="block text-xs text-brand-taupe">{help}</span>
            </span>
          </label>
        ))}
      </fieldset>
      <p className="mt-2 text-xs text-brand-taupe">Time-sensitive notices always email right away.</p>
      <div className="mt-3 flex flex-wrap items-center gap-3 text-sm">
        {state.saved && <span className="flex items-center gap-1 text-xs font-semibold text-emerald-700"><CheckCircle2 size={13} /> Saved</span>}
        {state.error && <span role="alert" className="text-red-700">{state.error}</span>}
        {data.email && (
          <button type="button" onClick={sendTest} disabled={test === "sending"} className="inline-flex items-center gap-1.5 font-semibold text-brand-navy underline disabled:opacity-50">
            <Mail size={14} /> Send me a test email
          </button>
        )}
        {test.startsWith("sent:") && <span className="text-xs text-emerald-700">On its way to {test.slice(5)} (within a minute or two).</span>}
        {test.startsWith("error:") && <span className="text-xs text-red-700">{test.slice(6)}</span>}
      </div>
    </section>
  );
}