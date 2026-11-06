Design a modern SaaS web application called "SupportMind AI" — an AI-powered customer support agent evaluation platform.

The platform helps support teams evaluate, monitor, and improve an AI customer support system trained on historical Twitter customer support conversations.

Create a desktop-first responsive design (1440px width) with tablet and mobile considerations.

Design Style:

* Clean, modern, premium SaaS product
* Similar quality level to Linear, Notion, Stripe Dashboard, Vercel, Intercom, Retool
* Minimalistic UI with strong hierarchy
* Spacious layouts
* Professional enterprise-grade appearance
* Soft shadows
* Consistent 8px spacing system
* Rounded corners (12px)
* Modern typography
* Light mode by default
* Accessibility compliant
* WCAG contrast standards
* Enterprise-ready UX
* Data-dense but visually clean

====================================
APPLICATION STRUCTURE
=====================

Create the following pages and flows.

1. Dashboard Overview
2. Conversation Review
3. Intent Classification Center
4. AI Reply Generation Studio
5. Escalation Decision Center
6. Evaluation & Analytics
7. Golden Dataset Manager
8. Failure Analysis Workspace
9. Human Review Queue
10. Settings & Configuration

====================================
GLOBAL LAYOUT
=============

Left Navigation Sidebar:

Dashboard
Conversations
Intents
Reply Generation
Escalations
Evaluation
Golden Dataset
Failure Analysis
Human Review
Settings

Top Navigation:

Search
Notifications
Model Status
Brand Selector
User Profile
Theme Toggle

Persistent Global Elements:

Model Health Indicator
Dataset Status
Last Evaluation Timestamp
Sync Status
Active Brand

====================================
PAGE 1 — DASHBOARD OVERVIEW
===========================

Purpose:
Provide overall AI support agent performance.

Widgets:

1. Total Conversations Processed
2. Intent Accuracy
3. Reply Quality Score
4. Escalation Accuracy
5. Human Agreement Rate
6. Auto Resolution Rate

Charts:

Intent Distribution
Escalation Trends
Reply Quality Trends
Daily Processing Volume
Confidence Distribution

Recent Activity Feed

Recent Failed Cases

Top Failure Categories

Quick Actions:

Upload Dataset
Run Evaluation
Review Failures
Export Results

Edge Cases:

Empty state
No dataset uploaded
Evaluation running
Model unavailable
API failure
Partial processing state

====================================
PAGE 2 — CONVERSATION REVIEW
============================

Purpose:
Inspect individual customer messages.

Three Panel Layout:

Left:
Conversation list

Center:
Conversation thread

Right:
AI Analysis

Conversation Card Contains:

Conversation ID
Customer Message
Predicted Intent
Confidence Score
Escalation Decision
Timestamp

Thread View:

Customer messages
Brand responses
AI generated response
Human response comparison

AI Analysis Panel:

Detected Intent
Confidence
Retrieved Similar Cases
Generated Reply
Escalation Reason
Risk Assessment

Actions:

Approve
Reject
Edit
Escalate
Flag

Edge Cases:

Long conversations
Multi-turn threads
Deleted messages
Corrupted data
Multiple intents in one message

====================================
PAGE 3 — INTENT CLASSIFICATION CENTER
=====================================

Purpose:
Manage and evaluate intents.

Intent Library:

Refund Issue
Delivery Delay
Wrong Item
Account Access
Payment Failure
Subscription Issue

Intent Detail View:

Examples
Frequency
Accuracy
Misclassifications

Visualization:

Intent Confusion Matrix

Intent Performance Table

Create New Intent Flow

Merge Intents Flow

Edge Cases:

Unknown intent
Multiple intents
Low confidence intent
Intent drift
Rare intents

====================================
PAGE 4 — AI REPLY GENERATION STUDIO
===================================

Purpose:
Review generated replies.

Layout:

Customer Query Panel

Retrieved Historical Examples

AI Generated Reply

Human Edited Reply

Quality Indicators:

Helpful
Accurate
Empathetic
Brand Compliant
Safe

Actions:

Regenerate
Compare Versions
Copy
Approve

Edge Cases:

Toxic customer language
Sensitive requests
Ambiguous requests
Missing context
Hallucinated responses

====================================
PAGE 5 — ESCALATION DECISION CENTER
===================================

Purpose:
Manage auto-handle vs human escalation.

Decision Card:

Message
Intent
Risk Level
Confidence

Decision:

Auto Handle
Escalate

Reason Display:

Legal Concern
Account Security
Sensitive Issue
Policy Restriction
Low Confidence

Visual Risk Meter

Escalation Analytics

Edge Cases:

Conflicting signals
Very low confidence
Potential abuse
High-value customers
Fraud indicators

====================================
PAGE 6 — EVALUATION & ANALYTICS
===============================

Purpose:
Prove the AI system works.

Metrics:

Intent Accuracy
Precision
Recall
F1 Score

Reply Metrics:

Quality Score
Human Agreement
Helpfulness

Escalation Metrics:

Correct Escalation Rate
False Escalation Rate
Missed Escalation Rate

Visualizations:

Trend Graphs
Comparison Charts
Benchmark Panels

Comparison Section:

Baseline Model
Rule-Based System
Current AI System

Edge Cases:

Small sample sizes
Evaluation bias
Missing labels

====================================
PAGE 7 — GOLDEN DATASET MANAGER
===============================

Purpose:
Manage manually labeled examples.

Dataset Table:

Conversation
Intent
Reply
Escalation Label
Reviewer

Filters:

Intent
Brand
Reviewer
Date

Actions:

Add Example
Edit Label
Approve Label

Progress Indicators:

Total Labels
Review Completion
Inter-Annotator Agreement

Edge Cases:

Label conflicts
Missing labels
Duplicate records

====================================
PAGE 8 — FAILURE ANALYSIS WORKSPACE
===================================

Purpose:
Understand model failures.

Failure Categories:

Wrong Intent
Bad Reply
Incorrect Escalation
Low Confidence
Missing Context

Failure Explorer:

Original Message
Prediction
Expected Result
Root Cause Notes

Visual Analytics:

Top Failure Types
Failure Trend
Intent Failure Heatmap

Actions:

Create Fix Task
Assign Owner
Export Failure

====================================
PAGE 9 — HUMAN REVIEW QUEUE
===========================

Purpose:
Review escalated conversations.

Queue Table:

Priority
Conversation
Reason
Risk Level
Assigned Reviewer

Bulk Actions:

Approve
Reject
Assign

Review Workflow:

Open
In Review
Resolved

Edge Cases:

Queue overload
Unassigned cases
Stale reviews

====================================
PAGE 10 — SETTINGS
==================

Sections:

Brand Selection

Model Configuration

Prompt Configuration

Evaluation Settings

Escalation Rules

User Permissions

Audit Logs

API Integrations

====================================
SYSTEM STATES
=============

Design all states:

Loading
Skeleton Loading
Success
Warning
Error
Empty State
Offline State
No Results
No Data
Permission Denied

====================================
TABLE COMPONENTS
================

Include:

Sorting
Filtering
Pagination
Search
Bulk Actions
Column Visibility
Export

====================================
MODALS
======

Upload Dataset

Run Evaluation

Create Intent

Escalation Confirmation

Delete Confirmation

====================================
DESIGN SYSTEM
=============

Create complete design system:

Colors
Typography
Spacing
Radius
Borders
Shadows
Icons
Buttons
Inputs
Dropdowns
Tables
Badges
Chips
Tabs
Tooltips
Toasts
Cards
Charts
Modals

====================================
RESPONSIVE REQUIREMENTS
=======================

Desktop
Tablet
Mobile

Collapse sidebar on smaller screens.

Tables become cards on mobile.

Maintain accessibility and usability.

====================================
FINAL DELIVERABLE
=================

Generate high-fidelity UI screens for every page, all key states, user flows, modal dialogs, dashboards, analytics views, empty states, error states, and responsive layouts.

The final result should feel like a premium enterprise AI operations platform used by companies to evaluate, monitor, and improve AI customer support agents at scale.
