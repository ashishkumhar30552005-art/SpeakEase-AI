// Emergency medical profile card, shown in large text so it can be handed to a doctor or helper.
export default function MedicalCard({ name, medical = {} }) {
  const rows = [
    ['Name', medical.fullName || name],
    ['Blood group', medical.bloodGroup],
    ['Allergies', medical.allergies],
    ['Medical conditions', medical.conditions],
    ['Medicines', medical.medications],
    ['How to communicate', medical.communicationNeeds],
    ['Emergency note', medical.emergencyNote]
  ].filter(([, v]) => v);
  return (
    <div className="card border-4 border-danger rounded-2xl p-5 bg-card">
      <h2 className="text-3xl font-extrabold text-danger mb-3">EMERGENCY MEDICAL CARD</h2>
      <dl className="space-y-3">
        {rows.map(([k, v]) => (
          <div key={k}>
            <dt className="text-sm uppercase tracking-wide text-muted">{k}</dt>
            <dd className="text-2xl font-bold whitespace-pre-wrap">{v}</dd>
          </div>
        ))}
      </dl>
    </div>
  );
}
