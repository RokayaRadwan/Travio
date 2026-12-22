// Jana — shared form for adding/editing an activity and for proposing one
// (FR-24, FR-25, FR-27, FR-28, FR-32). Restyled from ActivityForm.dc.html:
// a drawer on desktop, full screen on phones. Same props as before.
import { useId } from "react";
import { Button } from "../components/Button.jsx";
import Dialog, { DialogHeader } from "../components/Dialog.jsx";
import Field from "../components/Field.jsx";
import Icon from "../components/Icon.jsx";
import PlaceField from "../components/PlaceField.jsx";
import { dayLabel } from "./helpers";

export default function ActivityForm({
  form, days, title, submitLabel = "Save", showReason = false, note, near,
  onChange, onSave, onSaveAnyway, onCancel,
}) {
  const titleId = useId();
  const { values, errors } = form;
  const field = (name) => ({
    id: `act-${name}`,
    value: values[name],
    error: errors[name],
    onChange: (e) => onChange(name, e.target.value),
  });

  return (
    <Dialog labelledBy={titleId} onClose={onCancel} variant="drawer">
      <form
        className="act-form"
        onSubmit={(e) => { e.preventDefault(); onSave(); }}
        noValidate
      >
        <DialogHeader id={titleId} title={title} onClose={onCancel} />

        <Field label="Name *" {...field("name")} maxLength={100} placeholder="e.g. Qaitbay Citadel" data-autofocus />

        <div className="act-form__row">
          <Field label="Day *" as="select" {...field("day")}>
            {days.map((d, i) => <option key={d} value={d}>Day {i + 1} · {dayLabel(d)}</option>)}
          </Field>
          <Field label="Start time *" type="time" {...field("startTime")} />
          <Field label="Duration (min) *" type="number" min="5" max="1440" step="5" {...field("durationMin")} placeholder="e.g. 90" />
        </div>

        {/* A picked place carries its map pin (FR-24); typed text alone has none */}
        <PlaceField id="act-place" value={values.place} pinned={values.lat != null} near={near} error={errors.place}
          onType={(text) => { onChange("place", text); onChange("lat", null); onChange("lng", null); }}
          onPick={({ place, lat, lng }) => { onChange("place", place); onChange("lat", lat); onChange("lng", lng); }} />
        <Field label="Notes" as="textarea" rows={2} maxLength={1000} {...field("notes")} />
        <Field label="Links (one per line)" as="textarea" rows={2} {...field("links")} placeholder="https://…" />
        {showReason && (
          <Field label="Why should the group do this?" as="textarea" rows={2} maxLength={500} {...field("reason")} />
        )}

        {note && (
          <p className="act-form__note"><Icon name="clock" size={18} strokeWidth={2} />{note}</p>
        )}
        {errors.general && <p className="alert" role="alert">{errors.general}</p>}

        {form.overlap ? (
          <div className="act-form__overlap" role="alert">
            <p className="act-form__overlap-text">
              <Icon name="warning" size={18} strokeWidth={2} />
              <span>{form.overlap}</span>
            </p>
            <div className="act-form__buttons">
              <Button onClick={onSaveAnyway}>Continue anyway</Button>
              <Button variant="outline" onClick={() => document.getElementById("act-startTime").focus()}>Change time</Button>
            </div>
          </div>
        ) : (
          <div className="act-form__buttons">
            <Button type="submit" size="lg">{submitLabel}</Button>
            <Button variant="outline" size="lg" onClick={onCancel}>Cancel</Button>
          </div>
        )}
      </form>
    </Dialog>
  );
}
