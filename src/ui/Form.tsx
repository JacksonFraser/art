import Box from '@mui/material/Box'
import Button from '@mui/material/Button'
import Checkbox from '@mui/material/Checkbox'
import FormControlLabel from '@mui/material/FormControlLabel'
import Stack from '@mui/material/Stack'
import TextField from '@mui/material/TextField'
import type { TextFieldProps } from '@mui/material/TextField'
import Typography from '@mui/material/Typography'
import type { InputHTMLAttributes, ReactNode } from 'react'
import { useSubmit } from '#/lib/submit'
import { Problem } from './Notice'

/** What somebody filled in. */
export interface Answers {
  /** Empty when they left it out. */
  text: (name: string) => string
  /** Dollars as typed, in whole cents. */
  cents: (name: string) => number | undefined
  ticked: (name: string) => boolean
}

function read(form: HTMLFormElement): Answers {
  const data = new FormData(form)
  const text = (name: string) => {
    const value = data.get(name)
    return typeof value === 'string' ? value : ''
  }
  return {
    text,
    cents: (name) =>
      text(name) ? Math.round(Number(text(name)) * 100) : undefined,
    ticked: (name) => data.has(name),
  }
}

/** Fields, one button, and whatever went wrong when it was pressed. */
export function Form({
  submit: label,
  onSubmit,
  action,
  note,
  children,
}: {
  /** What the button says. */
  submit: string
  onSubmit: (answers: Answers) => Promise<unknown>
  /** Something else to press, beside the button. */
  action?: ReactNode
  /** Small print under the button. */
  note?: ReactNode
  children: ReactNode
}) {
  const { busy, problem, submit } = useSubmit()
  return (
    <Stack
      component="form"
      sx={{ gap: 3, maxWidth: '36rem' }}
      onSubmit={(event) => {
        event.preventDefault()
        const answers = read(event.currentTarget)
        void submit(() => onSubmit(answers))
      }}
    >
      {children}
      <Problem>{problem}</Problem>
      <Stack direction="row" sx={{ gap: 1, flexWrap: 'wrap', mt: 1 }}>
        <Button type="submit" variant="contained" size="large" loading={busy}>
          {label}
        </Button>
        {action}
      </Stack>
      {note && (
        <Typography variant="body2" color="textSecondary">
          {note}
        </Typography>
      )}
    </Stack>
  )
}

type Limits = Pick<
  InputHTMLAttributes<HTMLInputElement>,
  'inputMode' | 'max' | 'maxLength' | 'min' | 'pattern' | 'step'
>

/** One thing to fill in. Give it `options` to choose from a list instead. */
export function Field({
  hint,
  options,
  inputMode,
  max,
  maxLength,
  min,
  pattern,
  step,
  ...props
}: Omit<TextFieldProps, 'helperText' | 'select' | 'slotProps' | 'variant'> &
  Limits & {
    hint?: string
    options?: Record<string, string>
  }) {
  const isDate = props.type === 'datetime-local'
  return (
    <TextField
      {...props}
      helperText={hint}
      select={options !== undefined}
      slotProps={{
        htmlInput: { inputMode, max, maxLength, min, pattern, step },
        select: { native: true },
        // These always have something in them, so the label can't sit inside.
        inputLabel: options || isDate ? { shrink: true } : undefined,
      }}
    >
      {options && (
        <option value="" disabled>
          Choose
        </option>
      )}
      {options &&
        Object.entries(options).map(([value, label]) => (
          <option key={value} value={value}>
            {label}
          </option>
        ))}
    </TextField>
  )
}

export function Tick({
  name,
  label,
  required,
  defaultChecked,
}: {
  name: string
  label: ReactNode
  required?: boolean
  defaultChecked?: boolean
}) {
  return (
    <FormControlLabel
      required={required}
      control={<Checkbox name={name} defaultChecked={defaultChecked} />}
      label={label}
      sx={{
        alignItems: 'flex-start',
        '& .MuiFormControlLabel-label': { pt: 1.125 },
        '& .MuiFormControlLabel-asterisk': { display: 'none' },
      }}
    />
  )
}

/** Fields that belong on one line, where there's room. */
export function Together({
  widths,
  children,
}: {
  /** Such as `2fr 1fr`. */
  widths: string
  children: ReactNode
}) {
  return (
    <Box
      sx={{
        display: 'grid',
        gap: { xs: 3, sm: 2 },
        gridTemplateColumns: { xs: 'minmax(0, 1fr)', sm: widths },
        alignItems: 'start',
      }}
    >
      {children}
    </Box>
  )
}
