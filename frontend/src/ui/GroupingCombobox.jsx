const GroupingCombobox = ({ value, onChange, groupings = [], className }) => (
  <select
    className={className}
    value={value ?? ""}
    onChange={(e) => onChange(e.target.value ? Number(e.target.value) : "")}
  >
    <option value="">Sin agrupador</option>
    {groupings.map((g) => (
      <option key={g.id} value={g.id}>
        {g.name}
      </option>
    ))}
  </select>
);

export default GroupingCombobox;
