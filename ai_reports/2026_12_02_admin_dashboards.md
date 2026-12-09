# AI Use Report

Company: OpenAI
Date: December 2, 2026
Tool Name: Codex
Model Version: GPT-6.2 Sol Medium


## Description of AI Use

I used Codex to implement Story 15, which involved separating Jobs and Management into two dashboards for administrators. I first asked Codex to analyze the existing codebase and propose a plan. After reviewing the plan, I asked it to implement the changes, test the functionality, and review the code for potential issues.


## Description of AI-Generated Code

Codex created separate Jobs and Management dashboards and updated the administrator homepage, sidebar, and routing. It also implemented manager reassignment confirmation, improved error handling, and prevented duplicate submissions. All changes were made on the frontend while preserving the existing backend functionality.


## Reflection

Answer the following questions:

1. What, if any, mistakes or bad assumptions did the AI make that you
   had to re-prompt or otherwise correct for?

   During the final review, Codex identified issues with outdated data and duplicate submissions when navigating between dashboards. It corrected these issues and added a check for outdated manager assignments. When I independently ran the browser tests, they initially failed because Codex's test script assumed a different API URL. I asked Codex to investigate, and it corrected the testing configuration without modifying the application code.

2. How many iterations / rounds of prompting did you go through before
   you accepted the AI's output?

   I went through four iterations: initial analysis and planning, implementation, code review and corrections, and resolving the browser testing issue.

3. How much do you trust the code you are committing? What do you feel
   are the most likely problems that might result from committing this
   code?

   I have a high level of confidence in the code because I manually tested both dashboards and independently verified that the lint, build, and all 16 browser test groups passed. However, the browser tests used synthetic API responses, and I did not test live database writes. The most likely remaining issue would be multiple administrators attempting to change the same manager assignment at the same time.
