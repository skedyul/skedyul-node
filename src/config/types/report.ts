/**
 * App report definitions.
 *
 * A report names entities and entity fields. The workplace CRM map turns those
 * into models and columns when the report runs. Variants live on the report.
 * They are not rows, and they are not YAML.
 */

/** One column of a matrix variant. `match` is the order of entity match values. */
export interface AppReportColumn {
  /** Shown as the column heading. Blank is a valid paper column. */
  label?: string
  /** Ordered match values, such as test codes, that belong in this column. */
  match: string[]
}

/** Columns for one group value, such as a discipline. */
export interface AppReportVariantGroup {
  /** Value of the matrix group field this layout applies to. */
  group: string
  columns: AppReportColumn[]
}

/**
 * A layout selected by the subject field's value.
 * The fallback variant is used when the value is empty or matches no key.
 */
export interface AppReportVariant {
  /** Subject field value, such as a panel code. Omitted on the fallback. */
  key?: string
  fallback?: boolean
  groups: AppReportVariantGroup[]
}

export interface AppReportFieldColumn {
  /** Entity field handle. */
  field: string
  label: string
}

/** A relationship walk from the subject, named with entity handles. */
export interface AppReportRelation {
  relationship: string
  entity: string
  fields?: string[]
  relations?: AppReportRelation[]
}

export interface AppReportHeaderSection {
  kind: 'header'
  handle: string
  title?: string
  /** Entity field on the subject used as the title. */
  titleField?: string
  subtitleField?: string
  fields?: string[]
  relations?: AppReportRelation[]
}

export interface AppReportMatrixSection {
  kind: 'matrix'
  handle: string
  title?: string
  /** Child entity whose rows fill the matrix. */
  entity: string
  /** Relationship on that entity back to the subject. */
  relationship: string
  matchField: string
  groupField?: string
  rowField: string
  valueField: string
  lowField?: string
  highField?: string
  statusField?: string
  statusFallbackField?: string
  numericField?: string
  numericLowField?: string
  numericHighField?: string
  commentField?: string
}

/** Notes stored on a JSON field of the subject. */
export interface AppReportNotesSection {
  kind: 'notes'
  handle: string
  title?: string
  field: string
  groupKey?: string
  titleKey: string
  bodyKey: string
}

export interface AppReportTableVia {
  entity: string
  /** Relationship on the table entity pointing at this parent. */
  relationship: string
  /** Relationship on the parent pointing at the report subject. */
  parentRelationship: string
  columns?: AppReportFieldColumn[]
}

export interface AppReportTableSection {
  kind: 'table'
  handle: string
  title?: string
  entity: string
  relationship: string
  columns: AppReportFieldColumn[]
  via?: AppReportTableVia
}

/**
 * Columns come from related orders, not from a fixed variant.
 * Rows are the match values that were abnormal at least once.
 */
export interface AppReportTimelineSection {
  kind: 'timeline'
  handle: string
  title?: string
  entity: string
  relationship: string
  matchField: string
  groupField?: string
  rowField: string
  valueField: string
  lowField?: string
  highField?: string
  statusField?: string
  statusFallbackField?: string
  numericField?: string
  numericLowField?: string
  numericHighField?: string
  /** Status values that keep an analyte on the timeline. */
  abnormal?: string[]
  order: {
    /** Relationship on the subject pointing at the order. */
    relationship: string
    entity: string
    /** Relationship on the order pointing at the patient. */
    patientRelationship: string
    dateField: string
    dateFallbackField?: string
    labelField?: string
    limit?: number
  }
}

export type AppReportSection =
  | AppReportHeaderSection
  | AppReportMatrixSection
  | AppReportNotesSection
  | AppReportTableSection
  | AppReportTimelineSection

export interface AppReportSubject {
  entity: string
  /** Entity field whose value selects a variant. */
  variantField?: string
}

export interface AppReportDefinition {
  handle: string
  label: string
  /**
   * App whose CRM map resolves the entity handles.
   * Set on a workplace-owned report. An app-shipped report uses the install.
   */
  appHandle?: string
  subject: AppReportSubject
  sections: AppReportSection[]
  variants?: AppReportVariant[]
}

/**
 * Query reports.
 *
 * A query report is a number or a series for the whole workplace, such as
 * bookings per week. It is declared entirely here: installing the app makes
 * it available, and shipping a new app version changes it.
 *
 * The SQL names this app's entities and fields, never a table:
 *
 * - `{{@booking}}` is the workplace's table for the `booking` entity, with
 *   deleted rows left out. Give it an alias: `FROM {{@booking}} b`.
 * - `{{@booking.start_time}}` is the column mapped to that entity field.
 *   A relationship handle gives the column holding the related record's id.
 *   `id`, `created_at` and `updated_at` are always there.
 * - `{{range_from}}` and `{{range_to}}` are the dates of a `range` argument.
 *   Write the test as
 *   `(<expr>)::date >= '{{range_from}}'::date AND (<expr>)::date < '{{range_to}}'::date`
 *   on one line with single spaces, so "All time" can drop it.
 * - A `grain` argument swaps the unit of the query's one `date_trunc`.
 * - `{{<key>}}` is the `sql` of the picked option of the `choice` argument
 *   with that key. Nothing else can be put there.
 * - `AT TIME ZONE '<any zone>'` is rewritten to the workplace time zone.
 * - `{{#…}}` names a table of the platform's own. Only reports the platform
 *   ships can read those: an app report that uses it is not loaded.
 *
 * A workplace that has not mapped an entity or field the query names sees
 * the report as not set up, and the query does not run.
 */
export type AppQueryReportUnit = 'count' | 'money' | 'percent' | 'number'

/** The one figure or series the report stands for. */
export interface AppQueryReportMetric {
  /**
   * Stable name of the figure. With the app and report handles it identifies
   * the same measurement in every installation.
   */
  handle: string
  label: string
  unit: AppQueryReportUnit
  /** Set when the metric is one value per period. */
  period?: 'day' | 'week' | 'month'
  /**
   * Over a date range: `sum` adds the periods up, `value` reads the
   * `number` section's figure.
   */
  combine: 'sum' | 'value'
}

export interface AppQueryReportRangeOrGrainArg {
  /** `range` is a date range. `grain` is the period the chart groups by. */
  kind: 'range' | 'grain'
  label?: string
  /**
   * Starting value. Range: `all`, `YYYY-MM-DD/YYYY-MM-DD`, or a rolling
   * `preset:` of `today`, `7d`, `4w`, `3m`, `6m`, `12m`, `mtd`, `qtd`, `ytd`.
   * Grain: `day`, `week`, `month`, `quarter` or `year`.
   */
  value: string
}

export interface AppQueryReportChoiceOption {
  value: string
  label: string
  /**
   * What replaces `{{<key>}}` when this option is picked. A short fragment
   * (200 characters at most) of letters, digits, `_`, spaces, `, . " ( )` and
   * the operators `= < > ! + - * /`. No single quotes, `;`, comments or
   * `{{`. It is never sent to the browser.
   */
  sql: string
}

/**
 * A pick from options the report declares, such as top or bottom performers.
 * The person only ever chooses one of `options`: no text of theirs reaches
 * the SQL.
 */
export interface AppQueryReportChoiceArg {
  kind: 'choice'
  /**
   * Names the `{{<key>}}` token: lowercase letters, digits and `_`, starting
   * with a letter, 31 characters at most. Not `range`, `range_from`,
   * `range_to`, `grain`, `time_column`, `record`, `highlight` or
   * `test_report_id`.
   */
  key: string
  label: string
  /** The `value` of the option the report starts on. */
  value: string
  options: AppQueryReportChoiceOption[]
}

export type AppQueryReportArg =
  | AppQueryReportRangeOrGrainArg
  | AppQueryReportChoiceArg

/** What the chart would otherwise decide for itself. */
export interface AppQueryReportChart {
  mark?: 'bar' | 'line' | 'area'
  /**
   * A category bar chart is drawn largest first. `as_returned` keeps the
   * order of the SQL's rows instead.
   */
  order?: 'as_returned'
  /**
   * Rows of a period, a series label and a number: stack the series, as
   * bars for a few periods and an area for many. Without it only a
   * single-select field's values stack.
   */
  stack?: boolean
  /**
   * Rows of a period, a series label and a number: one bar per series, side
   * by side in each period, so the series compare by height. Wins over
   * `stack`, and is always bars.
   */
  group?: boolean
}

export interface AppQueryReportDetail {
  /** A column of the `number` section's row. */
  column: string
  label: string
  unit?: AppQueryReportUnit
}

export interface AppQueryReportSection {
  handle: string
  /**
   * `chart`: rows of a period (or a category) and one or more measures.
   * `number`: one row, read as a single figure.
   * `table`: rows as they come.
   */
  kind: 'chart' | 'number' | 'table'
  title?: string
  sql: string
  /**
   * The column that holds the section's figure. Required on `number`. On a
   * `chart` it states the figure the chart comes to, shown with the chart.
   */
  value?: string
  /**
   * Which row holds the figure. `row` (the default) is the first row.
   * `latest` is the row of the chart's last period, or the last row when the
   * rows have no period.
   */
  read?: 'row' | 'latest'
  /** Other columns of the figure's row, shown beside it. */
  details?: AppQueryReportDetail[]
  /**
   * The unit and label of this section's figure, when they are not the
   * report's `metric`: a weeks figure beside a percent chart.
   */
  unit?: AppQueryReportUnit
  label?: string
  /** `chart` only. */
  chart?: AppQueryReportChart
}

export interface AppQueryReportDefinition {
  kind: 'query'
  handle: string
  /** The report's name. It is the title wherever the report is shown. */
  label: string
  /** One line on what the report is, shown under its name. Never a title. */
  description?: string
  /**
   * What the report counts and how, in plain sentences: what is in, what is
   * left out, and what makes it read high or low. Shown in the information
   * tooltip beside the report's name, on a dashboard tile and on the Reports
   * page. 600 characters at most; longer text is cut. Without it the tooltip
   * shows `description`.
   */
  info?: string
  /**
   * `crm`: the report is about the workplace's own records, so the Reports
   * page lists it under CRM instead of under this app.
   */
  source?: 'crm'
  metric: AppQueryReportMetric
  args?: AppQueryReportArg[]
  sections: AppQueryReportSection[]
}
