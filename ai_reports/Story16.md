# AI Use Report

Company: OpenAI  
Date: December 1, 2026  
Tool Name: Codex  
Model Version: GPT-6 Luna High

## Description of AI Use

I used Codex to implement Story 16, which required the UI to give clearer feedback when users complete important actions. I first told codex about the kind of more clearer feed back that I was envisioning. I also gave it sample UIUX design ideas and implementations on actual websites. Then after going over the plan I had it inspect the code for the frontend and the backend. While work was only going to be done on the frontend, but I had to check and make sure that if there were any backend issues or not.

## Description of AI-Generated Code

Codex created a reusable toast system with success, error, and info notifications. small pop ups appear near the top of the viewport, automatically disappear after a few seconds, and can also be closed manually. The system was integrated only into actions such as clocking in and out, job applications, shift actions, calendar updates, reports, manager approvals, employee management, job creation, and correction reviews. Form validation and detailed errors were kept inline instead of being replaced by temporary pop ups. The code also made sure that it does not do pop ups for every small actions such as sending a text or other things.

## Reflection

1. What, if any, mistakes or bad assumptions did the AI make that you had to re-prompt or otherwise correct for?

   The main thing I had to clarify was that toasts / pop ups should not be used for every action. For example, sending every chat message should not create a notification. I also had to tell it to make sure that not everything should be a popup and the things that we had as inline messages stayed as inline messages.

2. How many iterations / rounds of prompting did you go through before you accepted the AI's output?

   I went through about 4 rounds of iteration.

3. How much do you trust the code you are committing? What do you feel are the most likely problems that might result from committing this code?

   I have a high level of confidence because the toast / popups system was implemented in phases and the frontend build passed with no warnings or errors. The most likely remaining issues would be inconsistent feedback on an action that was missed or an edge case where both an inline message and toast appear at the same time. Apart from this small concern everything else should be working perfectly fine. 