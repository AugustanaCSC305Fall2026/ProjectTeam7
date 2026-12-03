# AI Use Report

Company: OpenAI
Date: November 29, 2026
Tool Name: Codex
Model Version: GPT-6 Luna High


## Description of AI Use

I used Codex to diagnose and fix Story 6, where new messages were supposed to appear automatically without refreshing the messaging page. I asked Codex to inspect the existing REST, WebSocket, STOMP, and frontend messaging flow before making any changes. Then after reviewing the flow of the our backend system for messaging which was previously done I made plans with AI on how to build on what we already have, after the planning and reviewing I had codex implement the codes for it.


## Description of AI-Generated Code

Codex added WebSocket/STOMP support so that after a message is sent and saved through the existing REST API, the backend publishes the saved message to the correct user through a private WebSocket destination. The frontend subscribes to incoming messages and updates the currently open conversation automatically. It also used message IDs to avoid showing duplicate messages when the sender receives both the REST response and the WebSocket event.


## Reflection

Answer the following questions:

1. What, if any, mistakes or bad assumptions did the AI make that you
   had to re-prompt or otherwise correct for?

   The main thing that I had to focus my AI on was making sure that we built the websockets on what we already had and not starting eveything from scratch or overwriting the codes that we already had or classes and other files that we had already made.

2. How many iterations / rounds of prompting did you go through before
   you accepted the AI's output?

   I went through roughly 6-7 prompting and planning with AI even then after implementation I had to constantly prompt and had to remind things to it and give it instructions so that it did not halucinate and do the wrong thing and break the entire backend. 

3. How much do you trust the code you are committing? What do you feel
   are the most likely problems that might result from committing this
   code?

   The reason why I trust the code is because I had tested it myself and I understand and created the entire workflow of the story / system that we made. Even before implementing I had went multiple rounds of iterating and testing of what could go wrong or what could leak data or make the code vulnurable. The most likely problem that could possibly arrise is that there are some codes whose functions I do understand but since I have never personally used them, I cannot say that there are no unknown problems that particular line of code or syntax could cause. Since implementing websockets is also a first time for me.

