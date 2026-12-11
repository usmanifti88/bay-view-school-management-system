# UI Design

## Design direction

The interface uses a restrained school-administration style: deep navy navigation, a light blue-gray workspace, white data panels, and warm amber accents for active navigation and highlights. Typography uses the system sans-serif stack with compact table labels and larger, clear page headings.

| UI element | Treatment |
| --- | --- |
| Navigation | Fixed 252 px navy sidebar on desktop; active item uses a lighter blue surface and amber edge. |
| Workspace | Pale `#f5f7fb` background with a compact top bar and consistent page padding. |
| Panels | White surface, subtle border/shadow, section heading and descriptive helper text. |
| Actions | Primary blue buttons for commits, outlined buttons for secondary actions, icon buttons for row-level edit/view controls. |
| Status and metrics | Status badges use the stored workflow value; dashboard cards pair a concise label/value with an icon and optional tone. |
| Forms | Two-column field grid on wider screens, native labels and required indicators, modal dialogs for create/edit flows. |
| Data | Tables scroll horizontally within their panel; filters and CSV export controls sit above the relevant list. |

## Wireframes

### Desktop workspace

```text
┌──────────────────────┬────────────────────────────────────────────────────────────┐
│ Bay View             │ Workspace / Current page                 Today   User     │
│ SCHOOL MANAGEMENT    ├────────────────────────────────────────────────────────────┤
│                      │ Page title and description          [Primary action]      │
│  Dashboard           │                                                            │
│  Admissions          │ ┌──────────────┐ ┌──────────────┐ ┌──────────────┐        │
│  Students            │ │ Metric       │ │ Metric       │ │ Metric       │        │
│  Teachers            │ └──────────────┘ └──────────────┘ └──────────────┘        │
│  Assessments         │ ┌──────────────────────────────────────────────────────┐   │
│  Attendance          │ │ Search / status / month filters        Export CSV   │   │
│  Fees & finance      │ │------------------------------------------------------│   │
│  Reports             │ │ Database-backed rows with actions and status badges │   │
│                      │ └──────────────────────────────────────────────────────┘   │
│  School / User       │                                                            │
└──────────────────────┴────────────────────────────────────────────────────────────┘
```

### Mobile workspace

```text
┌──────────────────────────────────────┐
│ [Menu]  Workspace / Current page     │
├──────────────────────────────────────┤
│ Page title                           │
│ Description                          │
│ [Primary action]                     │
│ ┌────────────────┐ ┌────────────────┐│
│ │ Metric         │ │ Metric         ││
│ └────────────────┘ └────────────────┘│
│ Search / filters                     │
│ ┌───────────────────────────────────┐│
│ │ Horizontally scrollable table     ││
│ └───────────────────────────────────┘│
└──────────────────────────────────────┘
```

On narrow screens the sidebar becomes a dismissible drawer, page actions wrap, metric cards use a two-column grid, and form fields collapse to one column. Tables keep their columns and scroll inside the panel rather than forcing the entire page wider than the viewport.

## Interaction and accessibility

- Every workspace has a descriptive heading and role-appropriate navigation.
- Forms use visible labels, required markers, native input validation, and server-side validation.
- Modal forms can be dismissed with Escape or the close button; errors appear in an alert or toast.
- Icon-only row actions have accessible labels. Controls include visible text where an action could change school records.
- Read-only roles do not receive write controls, and the API independently blocks unauthorized requests.
