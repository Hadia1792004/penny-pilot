# Problem Statement and Objectives

> **Project:** Hisaab — *Every rupee, accounted for.*
> **Document status:** Phase 0 — Draft for supervisor review

---

## 1. Background

Many people, and students in particular, manage their money from memory, scattered notes, or bank SMS alerts. Cash spending, which is still common in Pakistan, often leaves no record at all. By the end of the month it is hard to answer basic questions: *How much did I spend? On what? Did I stay within my limit?*

Existing finance apps often:

- require an online account, which raises privacy concerns;
- are built around foreign currencies and banking systems;
- are cluttered with premium upsells, advertisements, or features the average user does not need.

## 2. Problem statement

> Individuals who want to control their personal spending lack a simple, private, and reliable way to record daily income and expenses in Pakistani Rupees, compare spending against a monthly budget, and understand where their money goes — without creating an online account or depending on an internet connection.

## 3. Proposed solution

**Hisaab** is an Android application that lets a user:

1. Record income and expenses in seconds.
2. Organise them into meaningful categories.
3. See their current balance and this month's totals at a glance.
4. Set an overall monthly budget and per-category budgets, and get clear warnings when approaching or exceeding them.
5. Understand spending patterns through simple charts and weekly/monthly summaries.

All data stays on the user's phone and the app works fully offline.

## 4. Target users

| Persona | Description | Key needs |
|---|---|---|
| **University student** (primary) | Lives on an allowance or part-time income; spends mostly in cash and small digital payments. | Fast entry, monthly budget, seeing where money goes. |
| **Young professional** | Receives a salary; wants to save a fixed amount each month. | Category budgets, monthly comparison, trends. |
| **Freelancer** | Irregular income from several sources. | Separating income sources, tracking net balance. |

Assumptions: users are comfortable with English-language apps, use Android phones, and track a single personal budget (not a shared household or business account).

## 5. Project objectives

### 5.1 Product objectives (what the app must achieve)

| ID | Objective | Measured by |
|---|---|---|
| PO-1 | Let a user record a transaction in **under 15 seconds** from opening the app. | Timed manual test (TC-NFR-01). |
| PO-2 | Show an accurate available balance and monthly income/expense totals. | Calculation tests (TC-DSH-*). |
| PO-3 | Let users organise transactions with default and custom categories. | Category test cases (TC-CAT-*). |
| PO-4 | Let users find any past transaction through search, filters, and sorting. | History test cases (TC-HIS-*). |
| PO-5 | Help users stay within monthly budgets through progress indicators and warnings at 80 % and 100 %. | Budget test cases (TC-BUD-*). |
| PO-6 | Present spending patterns through clear charts and summaries. | Report test cases (TC-REP-*). |
| PO-7 | Keep all data private on the device and available offline, surviving app restarts. | Persistence tests (TC-PER-*). |
| PO-8 | Provide a modern, consistent, accessible interface in light and dark themes. | UI review checklist, TC-UI-*. |

> **Clarification — Available Balance (PO-2):**
>
> **Available Balance = Total Income − Total Expenses**
>
> This is the **net recorded balance** calculated only from the transactions the user has entered in Hisaab. It is **not** a verified bank account, wallet, or cash balance; the app does not connect to any bank or payment service. Its accuracy depends on the user recording all of their income and expenses.

### 5.2 Learning and engineering objectives (what the project must demonstrate)

| ID | Objective |
|---|---|
| LO-1 | Apply a complete Software Development Life Cycle: requirements, design, implementation, testing, delivery. |
| LO-2 | Design and implement a normalised relational database with constraints, triggers, indexes, and versioned migrations. |
| LO-3 | Build a mobile application with React Native, Expo, and TypeScript using a clean, layered architecture. |
| LO-4 | Create and apply a consistent design system (colour, typography, spacing, components). |
| LO-5 | Handle money correctly (integer arithmetic) and validate all user input. |
| LO-6 | Write automated unit, component, and database tests, and perform structured manual testing on a real device. |
| LO-7 | Use Git and GitHub professionally: meaningful commits, branches, documentation, and review. |

## 6. Success criteria for Version 1

Version 1 is successful when:

1. Every **Must** functional requirement in [SCOPE_AND_REQUIREMENTS.md](SCOPE_AND_REQUIREMENTS.md) is implemented and its test cases pass.
2. All automated tests pass and the manual device test checklist is completed with no open *Critical* or *High* defects.
3. A release APK installs and runs on the student's Android phone.
4. The README contains real screenshots and accurate setup instructions.
5. The supervisor has reviewed and accepted the final deliverables.

## 7. Out of scope (summary)

Cloud sync, user accounts, authentication/app lock, multiple currencies, recurring transactions, notifications, PDF export, backup/restore, iOS testing, and shared/household budgets. See [SCOPE_AND_REQUIREMENTS.md §2](SCOPE_AND_REQUIREMENTS.md#2-scope).
