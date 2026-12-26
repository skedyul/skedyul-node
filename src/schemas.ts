import { z } from 'zod/v4'
import {
  EntityPoliciesSchema,
  SkillExampleSchema,
  SkillToolDefinitionSchema,
  CRMModelFieldRequirementsSchema,
} from './skills/types'

// ─────────────────────────────────────────────────────────────────────────────
// Env Variable Schemas
// ─────────────────────────────────────────────────────────────────────────────

export const EnvVisibilitySchema = z.enum(['visible', 'encrypted'])

export const InstallPhaseSchema = z.enum(['pre_install', 'post_install'])

export const EnvVariableDefinitionSchema = z.object({
  label: z.string(),
  scope: z.enum(['provision', 'install']).optional(),
  installPhase: InstallPhaseSchema.optional(),
  required: z.boolean().optional(),
  visibility: EnvVisibilitySchema.optional(),
  default: z.string().optional(),
  description: z.string().optional(),
  placeholder: z.string().optional(),
})

export const EnvSchemaSchema = z.record(z.string(), EnvVariableDefinitionSchema)

// ─────────────────────────────────────────────────────────────────────────────
// Compute Layer
// ─────────────────────────────────────────────────────────────────────────────

export const ComputeLayerTypeSchema = z.enum(['serverless', 'dedicated'])

// ─────────────────────────────────────────────────────────────────────────────
// Resource Dependencies
// ─────────────────────────────────────────────────────────────────────────────

export const FieldOwnerSchema = z.enum(['APP', 'SHARED'])

const PrimitiveSchema = z.union([z.string(), z.number(), z.boolean()])
const PrimitiveOrArraySchema = z.union([PrimitiveSchema, z.array(PrimitiveSchema)])

export const FilterOperatorSchema = z.enum([
  'eq',
  'neq',
  'gt',
  'gte',
  'lt',
  'lte',
  'in',
  'contains',
  'notContains',
  'not_contains',
  'startsWith',
  'starts_with',
  'endsWith',
  'ends_with',
  'isEmpty',
  'isNotEmpty',
])

export type FilterOperator = z.infer<typeof FilterOperatorSchema>

export const FilterConditionSchema = z.object({
  eq: PrimitiveOrArraySchema,
  neq: PrimitiveOrArraySchema,
  gt: PrimitiveOrArraySchema,
  gte: PrimitiveOrArraySchema,
  lt: PrimitiveOrArraySchema,
  lte: PrimitiveOrArraySchema,
  in: PrimitiveOrArraySchema,
  contains: PrimitiveOrArraySchema,
  notContains: PrimitiveOrArraySchema,
  not_contains: PrimitiveOrArraySchema,
  startsWith: PrimitiveOrArraySchema,
  starts_with: PrimitiveOrArraySchema,
  endsWith: PrimitiveOrArraySchema,
  ends_with: PrimitiveOrArraySchema,
  isEmpty: PrimitiveOrArraySchema,
  isNotEmpty: PrimitiveOrArraySchema,
}).partial()

export type FilterCondition = z.infer<typeof FilterConditionSchema>

export const StructuredFilterSchema = z.record(
  z.string(),
  FilterConditionSchema,
)

export type StructuredFilter = z.infer<typeof StructuredFilterSchema>

export const ModelDependencySchema = z.object({
  model: z.string(),
  fields: z.array(z.string()).optional(),
  where: StructuredFilterSchema.optional(),
})

export const ChannelDependencySchema = z.object({
  channel: z.string(),
})

export const WorkflowDependencySchema = z.object({
  workflow: z.string(),
})

export const ResourceDependencySchema = z.union([
  ModelDependencySchema,
  ChannelDependencySchema,
  WorkflowDependencySchema,
])

// ─────────────────────────────────────────────────────────────────────────────
// Model Schemas
// ─────────────────────────────────────────────────────────────────────────────

export const FieldDataTypeSchema = z.enum([
  'LONG_STRING',
  'STRING',
  'NUMBER',
  'BOOLEAN',
  'DATE',
  'DATE_TIME',
  'TIME',
  'FILE',
  'IMAGE',
  'RELATION',
  'OBJECT',
])

export const FieldOptionSchema = z.object({
  label: z.string(),
  value: z.string(),
  color: z.string().optional(),
  /** Lucide icon name in PascalCase (e.g. Dumbbell) */
  icon: z.string().optional(),
})

export const InlineFieldDefinitionSchema = z.object({
  limitChoices: z.number().optional(),
  options: z.array(FieldOptionSchema).optional(),
  minLength: z.number().optional(),
  maxLength: z.number().optional(),
  min: z.number().optional(),
  max: z.number().optional(),
  relatedModel: z.string().optional(),
  pattern: z.string().optional(),
})

export const AppFieldVisibilitySchema = z.object({
  data: z.boolean().optional(),
  list: z.boolean().optional(),
  filters: z.boolean().optional(),
})

export const FieldRequirementTypeSchema = z.enum(['optional', 'on_create', 'required'])

export const ModelFieldDefinitionSchema = z.object({
  handle: z.string(),
  label: z.string(),
  type: FieldDataTypeSchema.optional(),
  definition: z.union([InlineFieldDefinitionSchema, z.string()]).optional(),
  /** Field requirement type: 'optional', 'on_create', or 'required' */
  requirement: FieldRequirementTypeSchema.optional(),
  /** @deprecated Use `requirement` instead */
  required: z.boolean().optional(),
  unique: z.boolean().optional(),
  system: z.boolean().optional(),
  isList: z.boolean().optional(),
  defaultValue: z.object({ value: z.unknown() }).optional(),
  description: z.string().optional(),
  visibility: AppFieldVisibilitySchema.optional(),
  owner: FieldOwnerSchema.optional(),
})

export const ModelDefinitionSchema = z.object({
  handle: z.string(),
  name: z.string(),
  namePlural: z.string().optional(),
  labelTemplate: z.string().optional(),
  description: z.string().optional(),
  fields: z.array(ModelFieldDefinitionSchema),
  requires: z.array(ResourceDependencySchema).optional(),
  addDefaultPages: z.boolean().optional(),
  addNavigation: z.boolean().optional(),
  /** Root path for developer resource UI (e.g., '/access_requests'). Links internal model to a provision.pages entry. */
  page: z.string().optional(),
  env: EnvSchemaSchema.optional(),
})

// ─────────────────────────────────────────────────────────────────────────────
// App Entity Schemas (CRM map contracts)
// ─────────────────────────────────────────────────────────────────────────────

export const EntityFieldDefinitionSchema = z.object({
  handle: z.string(),
  label: z.string(),
  description: z.string().optional(),
  type: z
    .enum([
      'string',
      'long_string',
      'number',
      'boolean',
      'date',
      'datetime',
      'object',
    ])
    .optional(),
  isUnique: z.boolean().optional(),
  /** What a unique value is compared with; 'installation' when omitted */
  uniqueScope: z.enum(['installation', 'workplace']).optional(),
  required: z.boolean().optional(),
  /** Global FieldDefinition handle (e.g. calendar/recurrence, calendar/series_id) */
  definition: z.string().optional(),
  options: z
    .array(
      z.union([
        z.string(),
        z.object({ value: z.string(), label: z.string() }),
      ]),
    )
    .optional(),
  /**
   * AI metadata for agent tool schemas and field behavior.
   * - description: agent-facing description (richer than UI helptext)
   * - mutability: how freely the agent may write this field
   */
  aiMeta: z
    .object({
      description: z.string().optional(),
      mutability: z
        .enum(['always', 'restricted', 'create_only', 'immutable'])
        .optional(),
    })
    .optional(),
})

export const EntityRelationshipDefinitionSchema = z.object({
  handle: z.string(),
  label: z.string(),
  targetEntity: z.string().optional(),
  description: z.string().optional(),
})

/** Suggested CRM map defaults declared on an entity (consumed generically by core). */
export const EntityCrmMapDefaultsSchema = z.object({
  modelHandle: z.string(),
  matchFieldHandle: z.string().optional(),
  matchRuleEntityPaths: z.array(z.string()).optional(),
  fieldHandles: z.record(z.string(), z.string()),
  relationshipHandles: z.record(z.string(), z.string()).optional(),
  valueAliases: z
    .record(z.string(), z.record(z.string(), z.string()))
    .optional(),
})

export const EntityRuntimeToolsSchema = z.object({
  calendarWindowPull: z.string().min(1).optional(),
})

export const EntitySaveInteractionSchema = z.object({
  handle: z.string(),
  when: z.object({
    onCreate: z.boolean().optional(),
    onUpdate: z.boolean().optional(),
    fieldsChanged: z.array(z.string()).optional(),
    relationshipsChanged: z.array(z.string()).optional(),
  }),
  dialog: z.object({
    title: z.string(),
    message: z.string(),
    severity: z.enum(['warning', 'info']).optional(),
    fields: z.array(z.string()),
    defaults: z.record(z.string(), z.string()).optional(),
  }),
})

export const EntityDefinitionSchema = z.object({
  handle: z.string(),
  label: z.string(),
  labelPlural: z.string().optional(),
  description: z.string().optional(),
  fields: z.array(EntityFieldDefinitionSchema),
  contextFields: z.array(EntityFieldDefinitionSchema).optional(),
  relationships: z.array(EntityRelationshipDefinitionSchema).optional(),
  crmMapDefaults: EntityCrmMapDefaultsSchema.optional(),
  tools: EntityRuntimeToolsSchema.optional(),
  saveInteractions: z.array(EntitySaveInteractionSchema).optional(),
})

// ─────────────────────────────────────────────────────────────────────────────
// Relationship Schemas
// ─────────────────────────────────────────────────────────────────────────────

export const RelationshipCardinalitySchema = z.enum([
  'ONE_TO_ONE',
  'ONE_TO_MANY',
  'MANY_TO_ONE',
  'MANY_TO_MANY',
])

export const OnDeleteBehaviorSchema = z.enum([
  'NONE',
  'CASCADE',
  'RESTRICT',
  'SET_NULL',
])

export const RelationshipLinkSchema = z.object({
  model: z.string(),
  field: z.string(),
  label: z.string(),
})

export const RelationshipDefinitionSchema = z.object({
  source: RelationshipLinkSchema,
  target: RelationshipLinkSchema,
  cardinality: RelationshipCardinalitySchema,
  onDelete: OnDeleteBehaviorSchema.default('NONE'),
})

// ─────────────────────────────────────────────────────────────────────────────
// Channel Schemas
// ─────────────────────────────────────────────────────────────────────────────

/** Standard capability types for communication channels */
export const ChannelCapabilityTypeSchema = z.enum([
  'messaging', // Text-based: SMS, WhatsApp, Messenger, DMs
  'voice', // Audio calls: Phone, WhatsApp Voice, etc.
  'video', // Video calls (future)
])

/** Batch send + status poll capability (preferred over bare send_batch string) */
export const ChannelBatchCapabilitySchema = z.object({
  send: z.string(),
  get_status: z.string(),
})

/** Capability definition with display info and handler references */
export const ChannelCapabilitySchema = z.object({
  label: z.string(), // Display name: "SMS", "WhatsApp Messages"
  icon: z.string().optional(), // Lucide icon name
  receive: z.string().optional(), // Inbound webhook handler
  send: z.string().optional(), // Outbound tool handle
  send_batch: z
    .union([z.string(), ChannelBatchCapabilitySchema])
    .optional(), // Batch outbound tool handle, or { send, get_status }
  // Who may start a conversation: 'business' (default) or 'contact' (reply-only)
  initiation: z.enum(['business', 'contact']).optional(),
  // Free-form messages only within `hours` of the contact's last inbound message
  window: z.object({ hours: z.number().positive() }).optional(),
  // Provider template tools used outside the window
  templates: z
    .object({ create: z.string(), delete: z.string().optional() })
    .optional(),
})

/** Ask Skedyul opt-in on a channel (see AskSkedyulCapability). */
export const AskSkedyulCapabilitySchema = z.object({
  label: z.string(),
  icon: z.string().optional(),
  conversations: z.array(z.enum(['direct', 'group'])).min(1),
  addressing: z.enum(['installation', 'shared']),
  matchMemberBy: z.array(z.enum(['email', 'phone'])).min(1),
  groupReplies: z.enum(['mentioned', 'all']).optional(),
  send: z.string(),
})

/**
 * Field definition for channel field mappings.
 * Defines fields that can be mapped when linking a channel to a model.
 * One field should have identifier: true to mark it as the channel identifier.
 */
export const ChannelFieldDefinitionSchema = z.object({
  handle: z.string(),
  label: z.string(),
  /** Field definition reference or inline definition */
  definition: z.union([InlineFieldDefinitionSchema, z.string()]).optional(),
  /** Marks this field as the identifier field for the channel */
  identifier: z.boolean().optional(),
  /** Whether this field is required */
  required: z.boolean().optional(),
  /** Default value when creating a new field */
  defaultValue: z.object({ value: z.unknown() }).passthrough().optional(),
  /** Visibility settings for the field */
  visibility: z.object({
    data: z.boolean().optional(),
    list: z.boolean().optional(),
    filters: z.boolean().optional(),
  }).passthrough().optional(),
  /** Permission settings for the field */
  permissions: z.object({
    read: z.boolean().optional(),
    write: z.boolean().optional(),
  }).passthrough().optional(),
}).passthrough()

// ─────────────────────────────────────────────────────────────────────────────
// Channel management (Communication settings)
// ─────────────────────────────────────────────────────────────────────────────

const ChannelManagementToneSchema = z.enum(['success', 'pending', 'warning', 'danger', 'neutral'])

export const ChannelStatusMapSchema = z.record(
  z.string(),
  z.object({ label: z.string(), tone: ChannelManagementToneSchema }),
)

const formFieldBase = {
  key: z.string(),
  label: z.string(),
  help: z.string().optional(),
  required: z.boolean().optional(),
}

export const ChannelFormFieldDefinitionSchema = z.discriminatedUnion('kind', [
  z.object({
    ...formFieldBase,
    kind: z.literal('text'),
    default: z.string().optional(),
    placeholder: z.string().optional(),
    prefix: z.string().optional(),
    inputType: z.enum(['text', 'email', 'tel', 'url']).optional(),
    multiline: z.boolean().optional(),
  }),
  z.object({ ...formFieldBase, kind: z.literal('toggle'), default: z.boolean().optional() }),
  z.object({
    ...formFieldBase,
    kind: z.enum(['select', 'radio']),
    default: z.string().optional(),
    options: z.array(
      z.object({ value: z.string(), label: z.string(), description: z.string().optional() }),
    ),
  }),
  z.object({ ...formFieldBase, kind: z.literal('file'), accept: z.string().optional() }),
])

export const ChannelActionFormDefinitionSchema = z.object({
  title: z.string(),
  description: z.string().optional(),
  fields: z.array(ChannelFormFieldDefinitionSchema).min(1),
  submitLabel: z.string().optional(),
})

const ChannelActionFieldsSchema = z.object({
  handle: z.string(),
  label: z.string(),
  icon: z.string().optional(),
  variant: z.enum(['default', 'outline', 'ghost', 'destructive']).optional(),
  tool: z.string().optional(),
  href: z.string().optional(),
  confirm: z
    .object({ title: z.string(), body: z.string(), confirmLabel: z.string().optional() })
    .optional(),
  form: ChannelActionFormDefinitionSchema.optional(),
  when: z
    .object({ status: z.array(z.string()).optional(), notStatus: z.array(z.string()).optional() })
    .optional(),
  disabledWhen: z.object({ status: z.array(z.string()), reason: z.string() }).optional(),
})

/** A button that does something: it runs an app `tool` or follows an `href`. */
export const ChannelActionDefinitionSchema = ChannelActionFieldsSchema.refine(
  (a) => Boolean(a.tool || a.href),
  { message: 'An action needs a `tool` or an `href`' },
)

const sectionBase = {
  handle: z.string(),
  title: z.string(),
  description: z.string().optional(),
  icon: z.string().optional(),
}

const ChannelRequirementsSectionSchema = z.object({
  ...sectionBase,
  kind: z.literal('requirements'),
  scope: z.array(z.object({ label: z.string(), value: z.string() })).optional(),
  unlocks: z.string().optional(),
  items: z.array(
    z.object({
      handle: z.string(),
      title: z.string(),
      description: z.string().optional(),
      fields: z
        .array(z.object({ key: z.string(), label: z.string(), copy: z.boolean().optional() }))
        .optional(),
      actions: z
        .object({
          not_started: ChannelActionDefinitionSchema.optional(),
          in_review: ChannelActionDefinitionSchema.optional(),
          approved: ChannelActionDefinitionSchema.optional(),
          rejected: ChannelActionDefinitionSchema.optional(),
        })
        .optional(),
    }),
  ),
})

const ChannelConnectionSectionSchema = z.object({
  ...sectionBase,
  kind: z.literal('connection'),
  connection: z.string(),
  permissions: z
    .array(
      z.object({
        key: z.string(),
        description: z.string().optional(),
        requiredFor: z.string().optional(),
      }),
    )
    .optional(),
  emptyNote: z.string().optional(),
  connect: ChannelActionDefinitionSchema,
  reconnectLabel: z.string().optional(),
  disconnect: ChannelActionDefinitionSchema.optional(),
})

const ChannelResourcesSectionSchema = z.object({
  ...sectionBase,
  kind: z.literal('resources'),
  resource: z.string(),
  scope: z.enum(['installation', 'channel']).optional(),
  noun: z.string(),
  itemIcon: z.string().optional(),
  columns: z
    .array(
      z.object({
        key: z.string(),
        label: z.string(),
        align: z.enum(['left', 'right']).optional(),
      }),
    )
    .optional(),
  statuses: ChannelStatusMapSchema,
  filterByStatus: z.boolean().optional(),
  add: ChannelActionDefinitionSchema.optional(),
  actions: z.array(ChannelActionDefinitionSchema).optional(),
  empty: z.object({ title: z.string(), description: z.string().optional() }).optional(),
  footnote: z.string().optional(),
})

const ChannelDetailsSectionSchema = z.object({
  ...sectionBase,
  kind: z.literal('details'),
  source: z.object({ connection: z.string() }).optional(),
  items: z.array(
    z.object({
      label: z.string(),
      key: z.string(),
      badgeKey: z.string().optional(),
      badges: ChannelStatusMapSchema.optional(),
      help: z.string().optional(),
      helpKey: z.string().optional(),
      meter: z.object({ valueKey: z.string(), labelKey: z.string() }).optional(),
    }),
  ),
  action: ChannelActionDefinitionSchema.optional(),
})

const ChannelFormSectionSchema = z.object({
  ...sectionBase,
  kind: z.literal('form'),
  fields: z.array(ChannelFormFieldDefinitionSchema),
  showWhen: z
    .record(z.string(), z.object({ field: z.string(), equals: z.union([z.string(), z.boolean()]) }))
    .optional(),
  submit: ChannelActionDefinitionSchema.optional(),
})

const ChannelPurchaseSectionSchema = z.object({
  ...sectionBase,
  kind: z.literal('purchase'),
  filters: z.array(
    z.discriminatedUnion('kind', [
      z.object({
        kind: z.literal('select'),
        key: z.string(),
        label: z.string(),
        default: z.string(),
        options: z.array(z.object({ value: z.string(), label: z.string() })),
      }),
      z.object({
        kind: z.literal('text'),
        key: z.string(),
        label: z.string(),
        default: z.string().optional(),
        placeholder: z.string().optional(),
      }),
      z.object({
        kind: z.literal('multi'),
        key: z.string(),
        label: z.string(),
        options: z.array(
          z.object({ value: z.string(), label: z.string(), default: z.boolean().optional() }),
        ),
      }),
    ]),
  ),
  searchTool: z.string(),
  // Picking a result may only select it for the step; the step's `next` runs the tool.
  select: ChannelActionFieldsSchema,
  footnote: z.string().optional(),
})

const ChannelDomainsSectionSchema = z.object({
  ...sectionBase,
  kind: z.literal('domains'),
  purpose: z.string(),
  domain: z
    .object({ fromAttribute: z.string().optional(), fromValue: z.string().optional() })
    .optional(),
})

export const ChannelSectionDefinitionSchema = z.discriminatedUnion('kind', [
  ChannelDomainsSectionSchema,
  ChannelRequirementsSectionSchema,
  ChannelConnectionSectionSchema,
  ChannelResourcesSectionSchema,
  ChannelDetailsSectionSchema,
  ChannelFormSectionSchema,
  ChannelPurchaseSectionSchema,
])

export const ChannelManagementDefinitionSchema = z.object({
  noun: z.object({ one: z.string(), many: z.string() }),
  order: z.number().optional(),
  sync: z.object({ tool: z.string() }).optional(),
  archiveNote: z.string().optional(),
  features: z
    .array(
      z.object({
        key: z.string(),
        label: z.string(),
        icon: z.string().optional(),
        attribute: z.string().optional(),
      }),
    )
    .optional(),
  badges: z.array(z.object({ attribute: z.string(), statuses: ChannelStatusMapSchema })).optional(),
  setup: z
    .object({
      description: z.string().optional(),
      sections: z.array(ChannelSectionDefinitionSchema),
    })
    .optional(),
  tabs: z
    .array(
      z.object({
        handle: z.string(),
        label: z.string(),
        icon: z.string(),
        sections: z.array(ChannelSectionDefinitionSchema),
      }),
    )
    .optional(),
  add: z
    .object({
      title: z.string(),
      requires: z.object({ sections: z.array(z.string()), message: z.string() }).optional(),
      steps: z
        .array(
          z.object({
            handle: z.string(),
            title: z.string(),
            description: z.string().optional(),
            sections: z.array(ChannelSectionDefinitionSchema),
            next: ChannelActionDefinitionSchema,
            waiting: z.object({ title: z.string(), body: z.string() }).optional(),
          }),
        ),
      done: z.object({ title: z.string(), body: z.string() }),
    })
    .optional(),
})

export const DomainPurposeDefinitionSchema = z.object({
  handle: z.string(),
  label: z.string(),
  description: z.string().optional(),
})

export const ChannelDefinitionSchema = z.object({
  handle: z.string(),
  label: z.string(),
  description: z.string().optional(),
  icon: z.string().optional(),
  /** Product logo. An https URL or an SVG data URI. */
  iconUrl: z.string().optional(),
  /** Array of field definitions for this channel. One field must have identifier: true. */
  fields: z.array(ChannelFieldDefinitionSchema),
  // Capabilities keyed by standard type (messaging, voice, video) - all optional
  capabilities: z.object({
    messaging: ChannelCapabilitySchema.optional(),
    voice: ChannelCapabilitySchema.optional(),
    video: ChannelCapabilitySchema.optional(),
    askSkedyul: AskSkedyulCapabilitySchema.optional(),
  }),
  /** Communication settings: setup sections, extra tabs and the add flow. */
  management: ChannelManagementDefinitionSchema.optional(),
})

// ─────────────────────────────────────────────────────────────────────────────
// Workflow Schemas
// ─────────────────────────────────────────────────────────────────────────────

export const WorkflowActionInputSchema = z.object({
  key: z.string(),
  label: z.string(),
  fieldRef: z.object({
    fieldHandle: z.string(),
    entityHandle: z.string(),
  }).optional(),
  template: z.string().optional(),
})

export const WorkflowActionSchema = z.object({
  label: z.string(),
  handle: z.string(),
  batch: z.boolean().optional(),
  entityHandle: z.string().optional(),
  inputs: z.array(WorkflowActionInputSchema).optional(),
})

export const WorkflowDefinitionSchema = z.object({
  path: z.string(),
  label: z.string().optional(),
  handle: z.string().optional(),
  requires: z.array(ResourceDependencySchema).optional(),
  actions: z.array(WorkflowActionSchema),
})

// ─────────────────────────────────────────────────────────────────────────────
// Page Schemas
// ─────────────────────────────────────────────────────────────────────────────

export const PageTypeSchema = z.enum(['INSTANCE', 'LIST'])
export const PageBlockTypeSchema = z.enum(['form', 'spreadsheet', 'kanban', 'calendar', 'link', 'list', 'card'])
export const PageFieldTypeSchema = z.enum(['STRING', 'FILE', 'NUMBER', 'DATE', 'BOOLEAN', 'SELECT', 'FORM', 'RELATIONSHIP'])

export const PageFieldSourceSchema = z.object({
  model: z.string(),
  field: z.string(),
})

export const PageFormHeaderSchema = z.object({
  title: z.string(),
  description: z.string().optional(),
})

export const PageActionDefinitionSchema = z
  .object({
    handle: z.string(),
    label: z.string(),
    handler: z.string().optional(),
    href: z.string().optional(),
    icon: z.string().optional(),
    variant: z
      .enum(['primary', 'secondary', 'destructive', 'outline'])
      .optional(),
    isDisabled: z.union([z.boolean(), z.string()]).optional(),
    isHidden: z.union([z.boolean(), z.string()]).optional(),
  })
  .refine((data) => Boolean(data.handler || data.href), {
    message: 'Page action requires handler or href',
  })

// ─────────────────────────────────────────────────────────────────────────────
// FormV2 Component Schemas (mirrors skedyul-ui FormComponentV2)
// ─────────────────────────────────────────────────────────────────────────────

/** Base style props for FormV2 components */
export const FormV2StylePropsSchema = z.object({
  id: z.string(),
  row: z.number(),
  col: z.number(),
  className: z.string().optional(),
  hidden: z.boolean().optional(),
})

/** Button props for FieldSetting component */
export const FieldSettingButtonPropsSchema = z.object({
  label: z.string(),
  variant: z.enum(['default', 'destructive', 'outline', 'secondary', 'ghost', 'link']).optional(),
  size: z.enum(['default', 'sm', 'lg', 'icon']).optional(),
  isLoading: z.boolean().optional(),
  /** Can be boolean or Liquid template string that resolves to boolean */
  isDisabled: z.union([z.boolean(), z.string()]).optional(),
  leftIcon: z.string().optional(),
})

/** Relationship extension for dynamic data loading */
export const RelationshipExtensionSchema = z.object({
  model: z.string(),
})

/** Layout column definition */
export const FormLayoutColumnDefinitionSchema = z.object({
  field: z.string(),
  colSpan: z.number(),
  dataType: z.string().optional(),
  subQuery: z.unknown().optional(),
})

/** Layout row definition */
export const FormLayoutRowDefinitionSchema = z.object({
  columns: z.array(FormLayoutColumnDefinitionSchema),
})

/** FormLayoutConfig definition */
export const FormLayoutConfigDefinitionSchema = z.object({
  type: z.literal('form'),
  rows: z.array(FormLayoutRowDefinitionSchema),
})

/** Input component definition */
export const InputComponentDefinitionSchema = FormV2StylePropsSchema.extend({
  component: z.literal('Input'),
  props: z.object({
    label: z.string().optional(),
    placeholder: z.string().optional(),
    helpText: z.string().optional(),
    type: z.enum(['text', 'number', 'email', 'password', 'tel', 'url', 'hidden']).optional(),
    required: z.boolean().optional(),
    disabled: z.boolean().optional(),
    value: z.union([z.string(), z.number()]).optional(),
  }),
})

/** Textarea component definition */
export const TextareaComponentDefinitionSchema = FormV2StylePropsSchema.extend({
  component: z.literal('Textarea'),
  props: z.object({
    label: z.string().optional(),
    placeholder: z.string().optional(),
    helpText: z.string().optional(),
    required: z.boolean().optional(),
    disabled: z.boolean().optional(),
    value: z.string().optional(),
  }),
})

/** Select component definition */
export const SelectComponentDefinitionSchema = FormV2StylePropsSchema.extend({
  component: z.literal('Select'),
  props: z.object({
    label: z.string().optional(),
    placeholder: z.string().optional(),
    helpText: z.string().optional(),
    /** Static items array (will be populated by iterable if using dynamic items) */
    items: z.union([z.array(z.object({ value: z.string(), label: z.string() })), z.string()]).optional(),
    value: z.string().optional(),
    isDisabled: z.boolean().optional(),
    required: z.boolean().optional(),
  }),
  relationship: RelationshipExtensionSchema.optional(),
  /** For dynamic items using iterable pattern (e.g., 'system.models') */
  iterable: z.string().optional(),
  /** Template for each item in the iterable */
  itemTemplate: z.object({
    value: z.string(),
    label: z.string(),
  }).optional(),
})

/** Combobox component definition */
export const ComboboxComponentDefinitionSchema = FormV2StylePropsSchema.extend({
  component: z.literal('Combobox'),
  props: z.object({
    label: z.string().optional(),
    placeholder: z.string().optional(),
    helpText: z.string().optional(),
    items: z.array(z.object({ value: z.string(), label: z.string() })).optional(),
    value: z.string().optional(),
  }),
  relationship: RelationshipExtensionSchema.optional(),
})

/** Checkbox component definition */
export const CheckboxComponentDefinitionSchema = FormV2StylePropsSchema.extend({
  component: z.literal('Checkbox'),
  props: z.object({
    label: z.string().optional(),
    helpText: z.string().optional(),
    checked: z.boolean().optional(),
    disabled: z.boolean().optional(),
  }),
})

/** DatePicker component definition */
export const DatePickerComponentDefinitionSchema = FormV2StylePropsSchema.extend({
  component: z.literal('DatePicker'),
  props: z.object({
    label: z.string().optional(),
    helpText: z.string().optional(),
    value: z.union([z.string(), z.date()]).optional(),
    disabled: z.boolean().optional(),
  }),
})

/** TimePicker component definition */
export const TimePickerComponentDefinitionSchema = FormV2StylePropsSchema.extend({
  component: z.literal('TimePicker'),
  props: z.object({
    label: z.string().optional(),
    helpText: z.string().optional(),
    value: z.string().optional(),
    disabled: z.boolean().optional(),
  }),
})

/** ImageSetting component definition */
export const ImageSettingComponentDefinitionSchema = FormV2StylePropsSchema.extend({
  component: z.literal('ImageSetting'),
  props: z.object({
    label: z.string().optional(),
    description: z.string().optional(),
    helpText: z.string().optional(),
    accept: z.string().optional(),
  }),
})

/** FileSetting component definition for file uploads */
export const FileSettingComponentDefinitionSchema = FormV2StylePropsSchema.extend({
  component: z.literal('FileSetting'),
  props: z.object({
    label: z.string().optional(),
    description: z.string().optional(),
    helpText: z.string().optional(),
    accept: z.string().optional(),
    required: z.boolean().optional(),
    button: z.object({
      label: z.string().optional(),
      variant: z.enum(['default', 'outline', 'ghost', 'link']).optional(),
      size: z.enum(['sm', 'md', 'lg']).optional(),
    }).optional(),
  }),
})

/** Item template schema for server-side iterable rendering */
export const ListItemTemplateSchema = z.object({
  component: z.string(),
  span: z.number().optional(),
  mdSpan: z.number().optional(),
  lgSpan: z.number().optional(),
  props: z.record(z.string(), z.unknown()),
})

/** List component definition */
export const ListComponentDefinitionSchema = FormV2StylePropsSchema.extend({
  component: z.literal('List'),
  props: z.object({
    title: z.string().optional(),
    items: z.array(z.object({
      id: z.string(),
      label: z.string(),
      description: z.string().optional(),
    })).optional(),
    emptyMessage: z.string().optional(),
  }),
  model: z.string().optional(),
  labelField: z.string().optional(),
  descriptionField: z.string().optional(),
  icon: z.string().optional(),
  /** Context variable name to iterate over (e.g., 'phone_numbers') */
  iterable: z.string().optional(),
  /** Template for each item - use {{ item.xyz }} for field values */
  itemTemplate: ListItemTemplateSchema.optional(),
})

/** EmptyForm component definition */
export const EmptyFormComponentDefinitionSchema = FormV2StylePropsSchema.extend({
  component: z.literal('EmptyForm'),
  props: z.object({
    title: z.string().optional(),
    description: z.string().optional(),
    icon: z.string().optional(),
  }),
})

/** Alert component definition for display-only informational content */
export const AlertComponentDefinitionSchema = FormV2StylePropsSchema.extend({
  component: z.literal('Alert'),
  props: z.object({
    title: z.string(),
    description: z.string(),
    icon: z.string().optional(),
    variant: z.enum(['default', 'destructive']).optional(),
  }),
})

/** Event wiring overview for app install pages */
export const EventWiringPanelComponentDefinitionSchema =
  FormV2StylePropsSchema.extend({
    component: z.literal('EventWiringPanel'),
    props: z.object({
      eventTypes: z.array(
        z.object({
          type: z.string(),
          label: z.string(),
          sourceType: z.string().optional(),
          description: z.string().optional(),
          icon: z.string().optional(),
        }),
      ),
      recommendedWorkflowHandle: z.string().optional(),
    }),
  })

/** Forward declaration for FieldSetting with modalForm */
export type FormV2ComponentDefinition = z.infer<typeof FormV2ComponentDefinitionSchema>

/** Modal form definition for nested forms */
export const ModalFormDefinitionSchema: z.ZodType<{
  header: z.infer<typeof PageFormHeaderSchema>
  handler: string
  template?: string
  templateParams?: Record<string, unknown>
  fields?: FormV2ComponentDefinition[]
  layout?: z.infer<typeof FormLayoutConfigDefinitionSchema>
  actions?: z.infer<typeof PageActionDefinitionSchema>[]
}> = z.object({
  header: PageFormHeaderSchema,
  handler: z.string(),
  /** Named dialog template to use instead of inline fields */
  template: z.string().optional(),
  /** Template-specific params to pass to the dialog */
  templateParams: z.record(z.string(), z.unknown()).optional(),
  /** Inline field definitions (used when template is not specified) */
  fields: z.lazy(() => z.array(FormV2ComponentDefinitionSchema)).optional(),
  layout: FormLayoutConfigDefinitionSchema.optional(),
  actions: z.array(PageActionDefinitionSchema).optional(),
})

/** FieldSetting component definition */
export const FieldSettingComponentDefinitionSchema = FormV2StylePropsSchema.extend({
  component: z.literal('FieldSetting'),
  props: z.object({
    label: z.string(),
    description: z.string().optional(),
    helpText: z.string().optional(),
    mode: z.enum(['field', 'setting']).optional(),
    /** Status indicator - can be literal or Liquid template */
    status: z.string().optional(),
    /** Text to display alongside status badge - can be Liquid template */
    statusText: z.string().optional(),
    button: FieldSettingButtonPropsSchema,
  }),
  modalForm: ModalFormDefinitionSchema.optional(),
})

/** Union of all FormV2 component definitions */
export const FormV2ComponentDefinitionSchema = z.discriminatedUnion('component', [
  InputComponentDefinitionSchema,
  TextareaComponentDefinitionSchema,
  SelectComponentDefinitionSchema,
  ComboboxComponentDefinitionSchema,
  CheckboxComponentDefinitionSchema,
  DatePickerComponentDefinitionSchema,
  TimePickerComponentDefinitionSchema,
  FieldSettingComponentDefinitionSchema,
  ImageSettingComponentDefinitionSchema,
  FileSettingComponentDefinitionSchema,
  ListComponentDefinitionSchema,
  EmptyFormComponentDefinitionSchema,
  AlertComponentDefinitionSchema,
  EventWiringPanelComponentDefinitionSchema,
])

/** FormV2 props definition */
export const FormV2PropsDefinitionSchema = z.object({
  formVersion: z.literal('v2'),
  id: z.string().optional(),
  fields: z.array(FormV2ComponentDefinitionSchema),
  layout: FormLayoutConfigDefinitionSchema,
  /** Optional actions that trigger MCP tool calls */
  actions: z.array(PageActionDefinitionSchema).optional(),
})

/** Card block header definition */
export const CardBlockHeaderSchema = z.object({
  title: z.string(),
  description: z.string().optional(),
  descriptionHref: z.string().optional(),
})

/** Card block definition (CardV2-aligned) */
export const CardBlockDefinitionSchema = z.object({
  type: z.literal('card'),
  restructurable: z.boolean().optional(),
  header: CardBlockHeaderSchema.optional(),
  form: FormV2PropsDefinitionSchema,
  actions: z.array(PageActionDefinitionSchema).optional(),
  secondaryActions: z.array(PageActionDefinitionSchema).optional(),
  primaryActions: z.array(PageActionDefinitionSchema).optional(),
})

// ─────────────────────────────────────────────────────────────────────────────
// Legacy Page Field Definition (for backward compatibility)
// ─────────────────────────────────────────────────────────────────────────────

/** Base field definition */
const PageFieldDefinitionBaseSchema = z.object({
  handle: z.string(),
  type: PageFieldTypeSchema,
  label: z.string(),
  description: z.string().optional(),
  required: z.boolean().optional(),
  handler: z.string().optional(),
  source: PageFieldSourceSchema.optional(),
  options: z.array(z.object({ value: z.string(), label: z.string() })).optional(),
  accept: z.string().optional(),
  model: z.string().optional(),
})

/** Page field definition type */
export type PageFieldDefinition = z.infer<typeof PageFieldDefinitionBaseSchema> & {
  header?: z.infer<typeof PageFormHeaderSchema>
  fields?: PageFieldDefinition[]
  actions?: PageActionDefinition[]
}

/** Self-contained field definition for page blocks */
export const PageFieldDefinitionSchema: z.ZodType<PageFieldDefinition> = PageFieldDefinitionBaseSchema.extend({
  header: PageFormHeaderSchema.optional(),
  fields: z.lazy(() => z.array(PageFieldDefinitionSchema)).optional(),
  actions: z.lazy(() => z.array(PageActionDefinitionSchema)).optional(),
})

/** Legacy form block definition */
export const LegacyFormBlockDefinitionSchema = z.object({
  type: z.enum(['form', 'spreadsheet', 'kanban', 'calendar', 'link']),
  title: z.string().optional(),
  fields: z.array(PageFieldDefinitionSchema).optional(),
  readonly: z.boolean().optional(),
})

/** List block definition */
export const ListBlockDefinitionSchema = z.object({
  type: z.literal('list'),
  title: z.string().optional(),
  model: z.string(),
  labelField: z.string().optional(),
  descriptionField: z.string().optional(),
  icon: z.string().optional(),
  emptyMessage: z.string().optional(),
})

/** Union of all block types */
export const PageBlockDefinitionSchema = z.union([
  CardBlockDefinitionSchema,
  LegacyFormBlockDefinitionSchema,
  ListBlockDefinitionSchema,
])

/** Mode for context data fetching */
export const PageContextModeSchema = z
  .enum(['first', 'many', 'count', 'all'])
  .transform((val) => (val === 'all' ? 'many' : val))

/**
 * Page context filters schema.
 * Uses structured filter format: { fieldHandle: { operator: value } }
 * Values can be Liquid template strings, e.g., { id: { eq: '{{ path_params.id }}' } }
 */
export const PageContextFiltersSchema = z.record(
  z.string(),
  z.record(
    z.string(),
    z.union([PrimitiveSchema, z.array(PrimitiveSchema), z.string()]),
  ),
)

/** Single context item definition (model-based) */
export const PageContextItemDefinitionSchema = z.object({
  /** Model handle to fetch data from */
  model: z.string(),
  /** Fetch mode: 'first' returns single object, 'many' returns array, 'count' returns number */
  mode: PageContextModeSchema,
  /**
   * Optional filters. Supports:
   * - Simple key-value with Liquid templates: { id: '{{ path_params.id }}' }
   * - StructuredFilter format: { status: { eq: 'APPROVED' } }
   */
  filters: PageContextFiltersSchema.optional(),
  /** Optional limit for 'many' mode */
  limit: z.number().optional(),
})

/** Single context item definition (tool-based) */
export const PageContextToolItemDefinitionSchema = z.object({
  /** Tool name to invoke for fetching context data */
  tool: z.string(),
})

/** Context definition: variable name -> context item (model or tool-based) */
export const PageContextDefinitionSchema = z.record(
  z.string(),
  z.union([PageContextItemDefinitionSchema, PageContextToolItemDefinitionSchema])
)

/** @deprecated Use PageContextDefinitionSchema instead */
export const PageInstanceFilterSchema = z.object({
  model: z.string(),
  where: z.record(z.string(), z.unknown()).optional(),
})

// ─────────────────────────────────────────────────────────────────────────────
// Navigation Schemas
// ─────────────────────────────────────────────────────────────────────────────

/** Navigation item for sidebar */
export const NavigationItemSchema = z.object({
  /** Display label (supports Liquid templates) */
  label: z.string(),
  /** URL href (supports Liquid templates with path_params and context) */
  href: z.string(),
  /** Optional icon name */
  icon: z.string().optional(),
  /** When true, item is omitted from rendered navigation (supports Liquid templates) */
  hidden: z.union([z.boolean(), z.string()]).optional(),
})

/** Navigation section with title and items */
export const NavigationSectionSchema = z.object({
  /** Section title (supports Liquid templates) */
  title: z.string().optional(),
  /** Navigation items in this section */
  items: z.array(NavigationItemSchema),
})

/** Sidebar navigation configuration */
export const NavigationSidebarSchema = z.object({
  /** Sections to display in the sidebar */
  sections: z.array(NavigationSectionSchema),
})

/** Breadcrumb item */
export const BreadcrumbItemSchema = z.object({
  /** Display label (supports Liquid templates) */
  label: z.string(),
  /** Optional href - if not provided, item is not clickable */
  href: z.string().optional(),
})

/** Breadcrumb navigation configuration */
export const NavigationBreadcrumbSchema = z.object({
  /** Breadcrumb items from left to right */
  items: z.array(BreadcrumbItemSchema),
})

/** Full navigation configuration */
export const NavigationConfigSchema = z.object({
  /** Sidebar navigation */
  sidebar: NavigationSidebarSchema.optional(),
  /** Breadcrumb navigation */
  breadcrumb: NavigationBreadcrumbSchema.optional(),
})

/** Page audience - who can view this page */
export const PageAudienceSchema = z.enum(['install', 'developer', 'both'])

export const PageDefinitionSchema = z.object({
  /** Unique identifier within the app (snake_case) */
  handle: z.string().optional(),
  /** Human-readable display name */
  label: z.string(),
  /** Optional description for documentation/UI */
  description: z.string().optional(),
  type: PageTypeSchema,
  /** URL path for this page (e.g., '/phone-numbers' or '/phone-numbers/[id]' for dynamic segments) */
  path: z.string(),
  /** When true, this page is the default landing page for the app installation */
  default: z.boolean().optional(),
  /**
   * Page audience:
   * - 'install': Visible only to app installers (default)
   * - 'developer': Visible only to app developers/owners in Developer Console
   * - 'both': Visible in both contexts
   */
  audience: PageAudienceSchema.optional().default('install'),
  /**
   * Navigation configuration:
   * - true/false: show/hide in auto-generated navigation
   * - string: Liquid template that evaluates to true/false
   * - NavigationConfigSchema: full navigation override for this page (replaces base navigation)
   */
  navigation: z.union([z.boolean(), z.string(), NavigationConfigSchema]).optional().default(true),
  blocks: z.array(PageBlockDefinitionSchema),
  actions: z.array(PageActionDefinitionSchema).optional(),
  /** Context data to load for Liquid templates. appInstallationId filtering is automatic. */
  context: PageContextDefinitionSchema.optional(),
  /** @deprecated Use context instead */
  filter: PageInstanceFilterSchema.optional(),
})

// ─────────────────────────────────────────────────────────────────────────────
// Webhook Schemas
// ─────────────────────────────────────────────────────────────────────────────

export const WebhookHttpMethodSchema = z.enum(['GET', 'POST', 'PUT', 'DELETE', 'PATCH'])

export const WebhookTypeSchema = z.enum(['WEBHOOK', 'CALLBACK'])

export const WebhookHandlerDefinitionSchema = z.object({
  description: z.string().optional(),
  methods: z.array(WebhookHttpMethodSchema).optional(),
  /** Invocation type: WEBHOOK (fire-and-forget) or CALLBACK (waits for response). Defaults to WEBHOOK. */
  type: WebhookTypeSchema.optional(),
  handler: z.unknown(),
})

export const WebhooksSchema = z.record(z.string(), WebhookHandlerDefinitionSchema)

// ─────────────────────────────────────────────────────────────────────────────
// Provision Config Schema
// ─────────────────────────────────────────────────────────────────────────────
// Agent Definition Schema
// ─────────────────────────────────────────────────────────────────────────────

export const AgentDefinitionSchema = z.object({
  /** Unique identifier within the app (used for upserts) */
  handle: z.string().regex(/^[a-z0-9_-]+$/, 'Handle must be lowercase alphanumeric with dashes/underscores'),
  /** Display name */
  name: z.string().min(1),
  /** Description of what the agent does */
  description: z.string(),
  /** System prompt (static, no templating) */
  system: z.string(),
  /** Tool names to bind (can be empty for orchestrator agents) */
  tools: z.array(z.string()),
  /** Optional LLM model override */
  llmModelId: z.string().optional(),
  /** Parent agent that can call this agent ('composer' or another agent handle) */
  parentAgent: z.string().optional(),
})

export type AgentDefinition = z.infer<typeof AgentDefinitionSchema>

// ─────────────────────────────────────────────────────────────────────────────
// Install Config Schema
// ─────────────────────────────────────────────────────────────────────────────

/** Install-scoped env the CLI emits into the executable config (`install.env`) */
export const InstallConfigSchema = z.object({
  env: EnvSchemaSchema.optional(),
})

// ─────────────────────────────────────────────────────────────────────────────
// Provision Config Schema
// ─────────────────────────────────────────────────────────────────────────────

export const SetupStepKindSchema = z.enum(['app', 'crm', 'realtime', 'env'])

export const SetupStepDefinitionSchema = z.object({
  handle: z.string(),
  label: z.string(),
  description: z.string().optional(),
  kind: SetupStepKindSchema,
  requires: z.array(z.string()).optional(),
  entities: z.array(z.string()).optional(),
  workflowHandles: z.array(z.string()).optional(),
  envKeys: z.array(z.string()).optional(),
  listenToCrm: z.boolean().optional(),
  listenToEnv: z.boolean().optional(),
  capabilities: z.array(z.string()).optional(),
  actionTool: z.string().optional(),
  actionLabel: z.string().optional(),
})

export const BatchPaginationSchema = z.object({
  hasMore: z.boolean(),
  page: z.number().int().optional(),
  total: z.number().int().optional(),
  nextCursor: z.union([z.string(), z.number()]).optional(),
  limit: z.number().int().positive().optional(),
})

export const BatchOperationSetupResultSchema = z.object({
  state: z.record(z.string(), z.unknown()).optional(),
  total: z.number().int().nonnegative().optional(),
})

export const BatchCascadePhaseSchema = z.object({
  entity: z.string(),
  order: z.number().int(),
  wave: z.enum(['setup', 'page']),
  requires: z.array(z.string()).optional(),
})

export const BatchOperationIterateResultSchema = z.object({
  items: z.array(z.record(z.string(), z.unknown())),
  itemsByEntity: z
    .record(z.string(), z.array(z.record(z.string(), z.unknown())))
    .optional(),
  pagination: BatchPaginationSchema,
  state: z.record(z.string(), z.unknown()).optional(),
})

export const BatchOperationDefinitionSchema = z.object({
  handle: z.string(),
  label: z.string(),
  description: z.string().optional(),
  entity: z.string(),
  cascade: z.array(BatchCascadePhaseSchema).optional(),
  maxConcurrent: z.number().int().positive().optional(),
  pageSize: z.number().int().positive().optional(),
  icon: z.string().optional(),
})

/**
 * Skill definition for app provisioning.
 * Skills are capabilities that agents can use, with entity policies
 * defining which CRM operations the skill needs access to.
 */
export const ProvisionSkillDefinitionSchema = z.object({
  /** Unique identifier for the skill */
  handle: z.string(),
  /** Display name */
  name: z.string(),
  /** Short description for skill discovery */
  description: z.string().optional(),
  /** Full instructions injected into agent context when skill is loaded */
  instructions: z.string(),
  /** Entity policies - declares which entity operations this skill needs */
  entityPolicies: EntityPoliciesSchema.optional(),
  /** Additional tools (MCP, system) not covered by entity policies */
  tools: z.array(SkillToolDefinitionSchema).optional(),
  /** CRM context - specifies which model fields to include in schema */
  crmContext: z.object({
    models: z.record(z.string(), CRMModelFieldRequirementsSchema),
  }).optional(),
  /** Few-shot examples for the skill */
  examples: z.array(SkillExampleSchema).optional(),
  /**
   * Prompts forwarded onto the agent, or onto the app install when the skill
   * is app-owned. Answers are not stored on the skill.
   */
  variables: z
    .array(
      z.object({
        key: z.string(),
        prompt: z.string(),
        description: z.string().optional(),
        required: z.boolean().optional(),
        bind: z
          .object({
            tool: z.string(),
            input: z.string(),
          })
          .optional(),
        inject: z.enum(['instructions']).optional(),
      }),
    )
    .optional(),
})

export const ProvisionConfigSchema = z.object({
  env: EnvSchemaSchema.optional(),
  /** INTERNAL model definitions for data shared across installs */
  models: z.array(ModelDefinitionSchema).optional(),
  /** App entity contracts for install-time CRM maps (not shared or internal models) */
  entities: z.array(EntityDefinitionSchema).optional(),
  /** Relationship definitions between INTERNAL models */
  relationships: z.array(RelationshipDefinitionSchema).optional(),
  channels: z.array(ChannelDefinitionSchema).optional(),
  /** Why the app needs workplace domains; channel `domains` sections refer to these */
  domains: z.array(DomainPurposeDefinitionSchema).optional(),
  workflows: z.array(WorkflowDefinitionSchema).optional(),
  /** Base navigation configuration for all pages (can be overridden per page) */
  navigation: NavigationConfigSchema.optional(),
  pages: z.array(PageDefinitionSchema).optional(),
  /** Install setup checklist steps (opt-in) */
  setup: z.array(SetupStepDefinitionSchema).optional(),
  /** Batch operations for imports, syncs, and long-running tasks */
  batchOperations: z.array(BatchOperationDefinitionSchema).optional(),
  /** Skills provided by this app */
  skills: z.array(ProvisionSkillDefinitionSchema).optional(),
})

// ─────────────────────────────────────────────────────────────────────────────
// Main Config Schema
// ─────────────────────────────────────────────────────────────────────────────

export const SkedyulConfigSchema = z.object({
  name: z.string(),
  version: z.string().optional(),
  description: z.string().optional(),
  computeLayer: ComputeLayerTypeSchema.optional(),
  tools: z.unknown().optional(),
  webhooks: z.unknown().optional(),
  provision: z.union([ProvisionConfigSchema, z.unknown()]).optional(),
  agents: z.array(AgentDefinitionSchema).optional(),
})

export type ParsedSkedyulConfig = z.infer<typeof SkedyulConfigSchema>

export function safeParseConfig(data: unknown): ParsedSkedyulConfig | null {
  const result = SkedyulConfigSchema.safeParse(data)
  return result.success ? result.data : null
}

// ─────────────────────────────────────────────────────────────────────────────
// Exported Types
// ─────────────────────────────────────────────────────────────────────────────

export type FieldOwner = z.infer<typeof FieldOwnerSchema>
export type FieldRequirementType = z.infer<typeof FieldRequirementTypeSchema>
export type FieldOption = z.infer<typeof FieldOptionSchema>
export type InlineFieldDefinition = z.infer<typeof InlineFieldDefinitionSchema>
export type RelationshipCardinality = z.infer<typeof RelationshipCardinalitySchema>
export type OnDeleteBehavior = z.infer<typeof OnDeleteBehaviorSchema>
export type RelationshipLink = z.infer<typeof RelationshipLinkSchema>
export type RelationshipDefinition = z.infer<typeof RelationshipDefinitionSchema>
export type PageType = z.infer<typeof PageTypeSchema>
export type PageBlockType = z.infer<typeof PageBlockTypeSchema>
export type PageFieldType = z.infer<typeof PageFieldTypeSchema>
export type PageFieldSource = z.infer<typeof PageFieldSourceSchema>
export type PageActionDefinition = z.infer<typeof PageActionDefinitionSchema>
export type PageBlockDefinition = z.infer<typeof PageBlockDefinitionSchema>
export type PageContextMode = z.infer<typeof PageContextModeSchema>
export type PageContextFilters = z.infer<typeof PageContextFiltersSchema>
export type PageContextItemDefinition = z.infer<typeof PageContextItemDefinitionSchema>
export type PageContextToolItemDefinition = z.infer<typeof PageContextToolItemDefinitionSchema>
export type PageContextDefinition = z.infer<typeof PageContextDefinitionSchema>
/** @deprecated Use PageContextDefinition instead */
export type PageInstanceFilter = z.infer<typeof PageInstanceFilterSchema>
export type NavigationItem = z.infer<typeof NavigationItemSchema>
export type NavigationSection = z.infer<typeof NavigationSectionSchema>
export type NavigationSidebar = z.infer<typeof NavigationSidebarSchema>
export type BreadcrumbItem = z.infer<typeof BreadcrumbItemSchema>
export type NavigationBreadcrumb = z.infer<typeof NavigationBreadcrumbSchema>
export type NavigationConfig = z.infer<typeof NavigationConfigSchema>
export type PageAudience = z.infer<typeof PageAudienceSchema>
export type PageDefinition = z.infer<typeof PageDefinitionSchema>
export type ModelDependency = z.infer<typeof ModelDependencySchema>
export type ChannelDependency = z.infer<typeof ChannelDependencySchema>
export type WorkflowDependency = z.infer<typeof WorkflowDependencySchema>
export type ResourceDependency = z.infer<typeof ResourceDependencySchema>
export type ModelFieldDefinition = z.infer<typeof ModelFieldDefinitionSchema>
export type ModelDefinition = z.infer<typeof ModelDefinitionSchema>
export type EntityFieldDefinition = z.infer<typeof EntityFieldDefinitionSchema>
export type EntityRelationshipDefinition = z.infer<
  typeof EntityRelationshipDefinitionSchema
>
export type EntityCrmMapDefaults = z.infer<typeof EntityCrmMapDefaultsSchema>
export type EntityRuntimeTools = z.infer<typeof EntityRuntimeToolsSchema>
export type EntitySaveInteraction = z.infer<typeof EntitySaveInteractionSchema>
export type EntityDefinition = z.infer<typeof EntityDefinitionSchema>
export type ChannelCapabilityType = z.infer<typeof ChannelCapabilityTypeSchema>
export type ChannelCapability = z.infer<typeof ChannelCapabilitySchema>
export type ChannelFieldDefinition = z.infer<typeof ChannelFieldDefinitionSchema>
export type ChannelDefinition = z.infer<typeof ChannelDefinitionSchema>
export type WorkflowDefinition = z.infer<typeof WorkflowDefinitionSchema>
export type WebhookHttpMethod = z.infer<typeof WebhookHttpMethodSchema>
export type WebhookHandlerDefinition = z.infer<typeof WebhookHandlerDefinitionSchema>
export type Webhooks = z.infer<typeof WebhooksSchema>
export type InstallConfig = z.infer<typeof InstallConfigSchema>
export type ProvisionConfig = z.infer<typeof ProvisionConfigSchema>
export type ProvisionSkillDefinition = z.infer<typeof ProvisionSkillDefinitionSchema>
export type SetupStepKind = z.infer<typeof SetupStepKindSchema>
export type SetupStepDefinition = z.infer<typeof SetupStepDefinitionSchema>
export type BatchPagination = z.infer<typeof BatchPaginationSchema>
export type BatchOperationSetupResult = z.infer<
  typeof BatchOperationSetupResultSchema
>
export type BatchOperationIterateResult = z.infer<
  typeof BatchOperationIterateResultSchema
>
export type BatchOperationDefinition = z.infer<
  typeof BatchOperationDefinitionSchema
>

// FormV2 types
export type FormV2StyleProps = z.infer<typeof FormV2StylePropsSchema>
export type FieldSettingButtonProps = z.infer<typeof FieldSettingButtonPropsSchema>
export type RelationshipExtension = z.infer<typeof RelationshipExtensionSchema>
export type FormLayoutColumnDefinition = z.infer<typeof FormLayoutColumnDefinitionSchema>
export type FormLayoutRowDefinition = z.infer<typeof FormLayoutRowDefinitionSchema>
export type FormLayoutConfigDefinition = z.infer<typeof FormLayoutConfigDefinitionSchema>
export type ModalFormDefinition = z.infer<typeof ModalFormDefinitionSchema>
export type FormV2PropsDefinition = z.infer<typeof FormV2PropsDefinitionSchema>
export type CardBlockHeader = z.infer<typeof CardBlockHeaderSchema>
export type CardBlockDefinition = z.infer<typeof CardBlockDefinitionSchema>
export type LegacyFormBlockDefinition = z.infer<typeof LegacyFormBlockDefinitionSchema>
export type ListBlockDefinition = z.infer<typeof ListBlockDefinitionSchema>

// ─────────────────────────────────────────────────────────────────────────────
// Messaging Tool Schemas
// ─────────────────────────────────────────────────────────────────────────────

export const MessageSendChannelSchema = z.object({
  id: z.string(),
  handle: z.string(),
  identifierValue: z.string(),
})

export const MessageSendSubscriptionSchema = z.object({
  id: z.string(),
  identifierValue: z.string(),
})

export const MessageSendContactSchema = z.object({
  id: z.string(),
  name: z.string().optional(),
})

export const MessageSendRecipientSchema = z.object({
  address: z.string(),
  name: z.string().optional(),
  participantId: z.string().optional(),
  contactId: z.string().optional(),
})

export const MessageSendAttachmentSchema = z.object({
  filename: z.string(),
  url: z.string(),
  mimeType: z.string(),
  size: z.number(),
})

/**
 * An approved provider template to send instead of `content` (set when the
 * channel's messaging window is closed). `parameters` are named values.
 */
export const MessageSendTemplateSchema = z.object({
  id: z.string(),
  name: z.string(),
  language: z.string(),
  parameters: z.record(z.string(), z.string()).optional(),
})

export const MessageSendMessageSchema = z.object({
  id: z.string(),
  content: z.string(),
  contentRaw: z.string().optional(),
  title: z.string().optional(),
  attachments: z.array(MessageSendAttachmentSchema).optional(),
  /** When set, send this template instead of `content`. */
  template: MessageSendTemplateSchema.optional(),
})

export const MessageSendGroupSchema = z.object({
  identifierValue: z.string(),
  name: z.string().optional(),
})

export const MessageSendInputSchema = z.object({
  channel: MessageSendChannelSchema,
  subscription: MessageSendSubscriptionSchema.optional(),
  contact: MessageSendContactSchema.optional(),
  recipient: MessageSendRecipientSchema.optional(),
  group: MessageSendGroupSchema.optional(),
  message: MessageSendMessageSchema,
})

export const MessageSendOutputSchema = z.object({
  status: z.enum(['sent', 'queued', 'failed']),
  remoteId: z.string().optional(),
  /** Why a `failed` send failed. `window_closed`: outside the messaging window. */
  failureCode: z.enum(['window_closed', 'rejected', 'unknown']).optional(),
  failureReason: z.string().optional(),
})

// ─────────────────────────────────────────────────────────────────────────────
// Provider message templates (capabilities.messaging.templates)
// ─────────────────────────────────────────────────────────────────────────────

export const MessageTemplateCategorySchema = z.enum(['utility', 'marketing'])

export const MessageTemplateStatusSchema = z.enum([
  'pending',
  'approved',
  'rejected',
  'paused',
  'disabled',
])

export const MessageTemplateCreateInputSchema = z.object({
  channel: MessageSendChannelSchema,
  /** Unique, lowercase, [a-z0-9_]. */
  name: z.string(),
  language: z.string(),
  category: MessageTemplateCategorySchema,
  /** Body text. Named variables are written `{{name}}`. */
  body: z.string(),
  parameters: z
    .array(z.object({ name: z.string(), example: z.string() }))
    .optional(),
  footer: z.string().optional(),
})

export const MessageTemplateCreateOutputSchema = z.object({
  templateId: z.string(),
  status: MessageTemplateStatusSchema,
  reason: z.string().optional(),
  category: MessageTemplateCategorySchema.optional(),
})

export const MessageTemplateDeleteInputSchema = z.object({
  channel: MessageSendChannelSchema,
  templateId: z.string(),
  name: z.string(),
})

export const MessageTemplateDeleteOutputSchema = z.object({
  deleted: z.boolean(),
})

/** Payload for `communicationChannel.updateTemplateStatus`. */
export const MessageTemplateStatusUpdateSchema = z.object({
  templateId: z.string(),
  status: MessageTemplateStatusSchema,
  reason: z.string().optional(),
  category: MessageTemplateCategorySchema.optional(),
})

export type MessageSendTemplate = z.infer<typeof MessageSendTemplateSchema>
export type MessageTemplateCategory = z.infer<typeof MessageTemplateCategorySchema>
export type MessageTemplateStatus = z.infer<typeof MessageTemplateStatusSchema>
export type MessageTemplateCreateInput = z.infer<typeof MessageTemplateCreateInputSchema>
export type MessageTemplateCreateOutput = z.infer<typeof MessageTemplateCreateOutputSchema>
export type MessageTemplateDeleteInput = z.infer<typeof MessageTemplateDeleteInputSchema>
export type MessageTemplateDeleteOutput = z.infer<typeof MessageTemplateDeleteOutputSchema>
export type MessageTemplateStatusUpdate = z.infer<typeof MessageTemplateStatusUpdateSchema>

export type MessageSendChannel = z.infer<typeof MessageSendChannelSchema>
export type MessageSendSubscription = z.infer<typeof MessageSendSubscriptionSchema>
export type MessageSendContact = z.infer<typeof MessageSendContactSchema>
export type MessageSendRecipient = z.infer<typeof MessageSendRecipientSchema>
export type MessageSendGroup = z.infer<typeof MessageSendGroupSchema>
export type MessageSendAttachment = z.infer<typeof MessageSendAttachmentSchema>
export type MessageSendMessage = z.infer<typeof MessageSendMessageSchema>
export type MessageSendInput = z.infer<typeof MessageSendInputSchema>
export type MessageSendOutput = z.infer<typeof MessageSendOutputSchema>

// ─────────────────────────────────────────────────────────────────────────────
// Calendar window pull (entity.tools.calendarWindowPull)
// ─────────────────────────────────────────────────────────────────────────────

export const CalendarWindowPullWindowSchema = z.object({
  startAt: z.string(),
  endAt: z.string(),
  timezone: z.string().optional(),
})

export const CalendarWindowPullModelSchema = z.object({
  id: z.string(),
  handle: z.string().optional(),
})

export const CalendarWindowPullEntitySchema = z.object({
  handle: z.string(),
})

export const CalendarWindowPullCalendarsSchema = z.object({
  ids: z.array(z.string()).optional(),
})

export const CalendarWindowPullInputSchema = z.object({
  window: CalendarWindowPullWindowSchema,
  model: CalendarWindowPullModelSchema.optional(),
  entity: CalendarWindowPullEntitySchema.optional(),
  calendars: CalendarWindowPullCalendarsSchema.optional(),
})

export const CalendarWindowPullOutputSchema = z.object({
  calendarsUpserted: z.number().int().nonnegative(),
  eventsUpserted: z.number().int().nonnegative(),
  truncated: z.boolean(),
})

export type CalendarWindowPullWindow = z.infer<typeof CalendarWindowPullWindowSchema>
export type CalendarWindowPullModel = z.infer<typeof CalendarWindowPullModelSchema>
export type CalendarWindowPullEntity = z.infer<typeof CalendarWindowPullEntitySchema>
export type CalendarWindowPullCalendars = z.infer<
  typeof CalendarWindowPullCalendarsSchema
>
export type CalendarWindowPullInput = z.infer<typeof CalendarWindowPullInputSchema>
export type CalendarWindowPullOutput = z.infer<typeof CalendarWindowPullOutputSchema>

export const MessageBulkRecipientSchema = z.object({
  address: z.string(),
  renderedBody: z.string(),
  instanceId: z.string().optional(),
  threadId: z.string().optional(),
  messageId: z.string().optional(),
  contactId: z.string().optional(),
})

export const MessageBulkSendInputSchema = z.object({
  channel: MessageSendChannelSchema,
  recipients: z.array(MessageBulkRecipientSchema).min(1).max(10000),
  schedule: z.object({ at: z.string() }).optional(),
})

export const MessageBulkSendOutputSchema = z.object({
  status: z.enum(['accepted', 'failed']),
  /** Provider async batch id for status polling. Integrations map provider ids to this field. */
  externalChunkId: z.string().optional(),
  acceptedCount: z.number().int().nonnegative(),
  rejectedCount: z.number().int().nonnegative().optional(),
})

export type MessageBulkRecipient = z.infer<typeof MessageBulkRecipientSchema>
export type MessageBulkSendInput = z.infer<typeof MessageBulkSendInputSchema>
export type MessageBulkSendOutput = z.infer<typeof MessageBulkSendOutputSchema>

export const MessageBulkStatusMessageSchema = z.object({
  address: z.string(),
  status: z.string(),
  messageId: z.string().optional(),
  errorCode: z.union([z.string(), z.number()]).optional(),
  errorMessage: z.string().optional(),
})

export const MessageBulkStatusStatsSchema = z.object({
  total: z.number().int().nonnegative().optional(),
  recipients: z.number().int().nonnegative().optional(),
  attempts: z.number().int().nonnegative().optional(),
  unaddressable: z.number().int().nonnegative().optional(),
  queued: z.number().int().nonnegative().optional(),
  sent: z.number().int().nonnegative().optional(),
  scheduled: z.number().int().nonnegative().optional(),
  delivered: z.number().int().nonnegative().optional(),
  read: z.number().int().nonnegative().optional(),
  undelivered: z.number().int().nonnegative().optional(),
  failed: z.number().int().nonnegative().optional(),
  canceled: z.number().int().nonnegative().optional(),
})

export const MessageBulkStatusInputSchema = z.object({
  channel: MessageSendChannelSchema,
  externalChunkId: z.string().min(1),
})

export const MessageBulkStatusOutputSchema = z.object({
  externalChunkId: z.string(),
  status: z.string(),
  complete: z.boolean(),
  /**
   * When true, the provider skipped real delivery (e.g. MOCK_OUTBOUND_MESSAGES).
   * Core should mark all recipients in the chunk as sent without per-message rows.
   */
  mock: z.boolean().optional(),
  stats: MessageBulkStatusStatsSchema.optional(),
  messages: z.array(MessageBulkStatusMessageSchema),
})

export type MessageBulkStatusMessage = z.infer<
  typeof MessageBulkStatusMessageSchema
>
export type MessageBulkStatusStats = z.infer<typeof MessageBulkStatusStatsSchema>
export type MessageBulkStatusInput = z.infer<typeof MessageBulkStatusInputSchema>
export type MessageBulkStatusOutput = z.infer<
  typeof MessageBulkStatusOutputSchema
>

// ─────────────────────────────────────────────────────────────────────────────
// Type Guards
// ─────────────────────────────────────────────────────────────────────────────

export function isModelDependency(dep: ResourceDependency): dep is ModelDependency {
  return 'model' in dep
}

export function isChannelDependency(dep: ResourceDependency): dep is ChannelDependency {
  return 'channel' in dep
}

export function isWorkflowDependency(dep: ResourceDependency): dep is WorkflowDependency {
  return 'workflow' in dep
}

// ─────────────────────────────────────────────────────────────────────────────
// CRM Schema Exports (for workplace-level migrations)
// ─────────────────────────────────────────────────────────────────────────────

export {
  // Zod schemas
  CRMFieldTypeSchema,
  CRMFieldRequirementSchema,
  CRMFieldOptionSchema,
  CRMFieldDefinitionSchema,
  CRMFieldAppearanceSchemaZ,
  CRMFieldAiMetaSchemaZ,
  CRMFieldSchemaZ,
  CRMModelSchemaZ,
  CRMCardinalitySchema,
  CRMOnDeleteSchema,
  CRMRelationshipLinkSchema,
  CRMRelationshipSchemaZ,
  CRMSchemaZ,
  // Functions
  defineSchema,
  validateCRMSchema,
  parseCRMSchema,
  safeParseCRMSchema,
} from './schemas/index'

export type {
  CRMFieldType,
  CRMFieldRequirement,
  CRMFieldOption,
  CRMFieldDefinition,
  CRMFieldAppearance,
  CRMFieldAiMeta,
  CRMFieldSchema,
  CRMModelSchema,
  CRMCardinality,
  CRMOnDelete,
  CRMRelationshipLink,
  CRMRelationshipSchema,
  CRMSchema,
  CRMSchemaValidationResult,
} from './schemas/index'
