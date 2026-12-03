# AI Use Report

Company: OpenAI  
Date: December 1, 2026  
Tool Name: Codex  
Model Version: GPT-6 Luna High

## Description of AI Use

I used Codex to implement Story 14, which allows employees to report coworkers for inappropriate behavior. I first asked Codex to inspect the existing messaging, job, and employee structure and propose a plan. After reviewing the plan, I had to re evaluate and create the plan because there were some problems with the proposed plan. Then after multiple reviews I had codex  implement the backend reporting system and the frontend reporting interface.

## Description of AI-Generated Code

Codex created the report model, DTOs, repository, service, controllers, and security rules on the backend. It also created a reusable report model on the frontend and added report options to coworker conversations and the contact picker on the drop down option.

## Reflection

1. What, if any, mistakes or bad assumptions did the AI make that you had to re-prompt or otherwise correct for?

   I had to clarify the requirements several times. Instead of reports going to administrators, I decided they should go to the manager responsible for the shared job. I also clarified that employees should only report coworkers and should not be able to report whom ever they want. I also had to make sure that a seperate webpage was not created just for reporting and it was implemented on the very same page as messaging.

2. How many iterations / rounds of prompting did you go through before you accepted the AI's output?

   I went through about 5 main rounds of iteration before implementatio and maybe around 2 after starting implementation.

3. How much do you trust the code you are committing? What do you feel are the most likely problems that might result from committing this code?

   The reason why I trust the code is because I had tested it myself and I understand and created the entire workflow of the story / system that we made. Even before implementing I had went multiple rounds of iterating and testing of what could go wrong or what could leak data or make the code vulnurable. The most likely problem that could possibly arrise is that there are some codes whose functions I do understand but since I have never personally used them, I cannot say that there are no unknown problems that particular line of code or syntax could cause. Since implementing websockets is also a first time for me.