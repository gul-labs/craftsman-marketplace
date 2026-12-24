# Forms

The schema, the form hook and the submit lifecycle. Field design (labels, `autocomplete`,
`inputmode`, touch targets) and the accessibility standard belong to `craft-ux`; the server's own
validation belongs to `craft-security` and `craft-backend`.

## Contents

- [One schema](#one-schema)
- [Form hook](#form-hook)
- [Validation timing and errors](#validation-timing-and-errors)
- [Submit lifecycle](#submit-lifecycle)
- [React 19 form actions](#react-19-form-actions)
- [Long forms](#long-forms)

## One schema

Define the shape once in the repo's schema library (Zod by default) and derive the type from it,
instead of a parallel `interface` that drifts. Cross-field rules and coercion live in the schema, not
in handler `if`s. Export it so the server parses with the same definition; the client check is
feedback, the server check is the gate.

```ts
// signup-schema.ts: Zod 4
import { z } from 'zod'

export const SignupSchema = z.object({
  email: z.email(), // Zod 3: z.string().email()
  password: z.string().min(8),
})
export type SignupInput = z.infer<typeof SignupSchema>
```

A one- or two-field form with native constraint validation (`required`, `type="email"`) needs no
schema library in the browser.

## Form hook

For anything larger, use the repo's form library (React Hook Form, TanStack Form) rather than a
`useState` per field. Connect the schema through its resolver (`zodResolver`). Prefer uncontrolled
`register` for plain inputs and `Controller` for custom ones.

## Validation timing and errors

- First validate on blur, then on change once a field has errored (React Hook Form: `mode: 'onTouched'`;
  `reValidateMode` only takes over after a submit). Uniqueness checks run on blur or come back from the submit.
- On submit, focus the first invalid field. `shouldFocusError` (on by default) reaches only fields
  whose registered ref has `focus()`, so wire custom inputs' refs.
- Put each message beside its field, connected with `aria-invalid` and `aria-describedby` (append the
  error id to existing hint ids), in a `role="alert"` region that stays mounted while its text
  changes. `craft-ux` owns this standard.
- A form that creates or changes a record, with no check in the browser, whose blank or junk values
  the server also stores (as sent or after trimming) is a finding (`form-validation-broken`): blank or junk records are stored. A server that swaps in a default is judged by what the user sent. A default for an optional field left blank stores nothing wrong, unless blank is itself an answer the user can give (no end date, no limit). A default stored in place of that answer, of an invalid value, or of a blank required field is the same finding on a new record and on a saved one: the record holds a value nobody chose. Showing the stored value afterwards does not undo it. Native constraints
  count as a check. The missing server check is `craft-backend`'s `missing-input-validation`; a
  server rejection the code detects but never shows the user, logged or not, is `form-error-swallowed`;
  one the code never detects at all (it reads neither the status nor an error in the body) is
  `unchecked-response`.

## Submit lifecycle

- Enabled before the first attempt; a greyed button with no explanation is a dead end.
- Disabled and labelled while in flight, and re-enabled when the request settles. That is enough when
  every submit path goes through the button or through a handler that checks the same pending state.
  A native form post with no script has no pending state: its repeat is `craft-backend`'s to report.
  A path that skips both (a programmatic resubmit) needs an early return, for example on an in-flight
  ref. For anything that charges or creates, the server also needs an idempotency
  key (`craft-backend`).
- Server field errors map back onto the fields (`setError`); form-level failures are visible, not
  only logged.
- Clear the form only after confirmed success.

## React 19 form actions

`<form action={fn}>` (Next.js Server Actions, React 19 apps) **resets uncontrolled fields when the
action finishes without throwing, including when it returns validation errors**. Return the
submitted values with the error and feed them back, except passwords and payment fields, which the
user types again:

```tsx
// rename-form.tsx: React 19 form action (Next.js App Router, or any React 19 app)
'use client'
import { useActionState } from 'react'
import { renameProject } from './actions' // checks the caller, re-parses, returns { values, error }

export function RenameForm({ name }: { name: string }) {
  const [state, formAction, isPending] = useActionState(renameProject, {
    values: { name, plan: 'free', news: false },
    error: '',
  })
  return (
    <form action={formAction}>
      <fieldset disabled={isPending}>
        <label htmlFor="name">Project name</label>
        <input id="name" name="name" defaultValue={state.values.name}
          aria-invalid={Boolean(state.error)} aria-describedby="name-error" />
        <select key={state.values.plan} name="plan" defaultValue={state.values.plan}>
          <option value="free">free</option>
          <option value="pro">pro</option>
        </select>
        <input type="checkbox" name="news" defaultChecked={state.values.news} />
        <p id="name-error" role="alert">{state.error}</p>
        <button>Save</button>
      </fieldset>
    </form>
  )
}
```

The `key` on `<select>` matters: React applies a select's `defaultValue` only when it mounts, so
without it the reset puts back the option it mounted with and the user's choice is lost.
The `fieldset` locks every field while the save runs: the reset would silently erase anything typed in
the meantime.

## Long forms

- One schema per step, validated before advancing, composed for the final parse. Render the active
  step and keep earlier values in form state.
- Save a draft only where losing it hurts, never passwords or payment fields, and clear it on logout
  (`state.md`, browser storage).
- Text lost on leaving the page with no warning or draft is `form-input-lost` only for long text or many
  fields (an editor, a multi-step form). Autosave that covers only some states (drafts, but not a new
  or a published record) leaves the others uncovered. A short server-rendered form needs no leave warning. A dialog that closes in place,
  with no navigation, and discards its input is `craft-ux`'s.
