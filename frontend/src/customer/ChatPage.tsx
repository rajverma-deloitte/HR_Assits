import {
  FormEvent,
  useCallback,
  useEffect,
  useRef,
  useState,
} from "react";
import { LIVE_CASE_ID, useEscalation } from "../lib/escalation";
import { apiFetch } from "../lib/api";

type Message = {
  id: string;
  role: "user" | "assistant";
  content: string;
  timestamp: Date;
};

type Escalation = {
  decision?: string;
  reason?: string;
};

type BackendResult = {
  generated_response?: string;

  escalation?: Escalation;

  intent?: unknown;

  [key: string]: unknown;
};

type BackendResponse = {
  result?: BackendResult;

  generated_response?: string;

  escalation?: Escalation;

  [key: string]: unknown;
};

const quickReplies = [
  "Track my order",
  "Start a return",
  "Account issue",
  "Payment problem",
];

export default function ChatPage() {
  const { liveCase, dispatch } = useEscalation();
  const messages = liveCase.messages;

  const addMessage = useCallback((message: Message) => {
    dispatch({
      type: 'ADD_MESSAGE',
      caseId: LIVE_CASE_ID,
      message: {
        id: message.id,
        sender: message.role === 'user' ? 'customer' : 'ai',
        text: message.content,
        time: message.timestamp.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
      },
    });
  }, [dispatch]);

  const [input, setInput] = useState("");

  const [isLoading, setIsLoading] =
    useState(false);

  const [error, setError] =
    useState<string | null>(null);

  /*
   * This contains ONLY the escalation
   * information returned by the backend.
   *
   * The frontend does NOT decide whether
   * escalation is required.
   */
  const [escalation, setEscalation] =
    useState<Escalation | null>(null);

  /*
   * True after the customer clicks
   * "Contact human agent".
   */
  const humanRequested = liveCase.status === 'pending_human' || liveCase.status === 'human_active';
  const waitingForAgent = liveCase.status === 'pending_human';
  const humanActive = liveCase.status === 'human_active';

const messagesContainerRef =
  useRef<HTMLDivElement | null>(null);

useEffect(() => {
  const container = messagesContainerRef.current;

  if (!container) return;

  container.scrollTo({
    top: container.scrollHeight,
    behavior: "smooth",
  });
}, [messages, isLoading, escalation]);


  /*
   * Send message to backend.
   */
  const sendMessage = useCallback(
    async (text: string) => {
      const customerQuery = text.trim();

      if (!customerQuery) {
        return;
      }

      /*
       * Don't allow another request while
       * the current request is running.
       */
      if (isLoading) {
        return;
      }

      if (waitingForAgent) {
        return;
      }

      setInput("");
      setError(null);

      /*
       * Remove an old escalation card when
       * starting another AI request.
       */
      setEscalation(null);

      /*
       * Add user's message immediately.
       */
      const userMessage: Message = {
        id: `${Date.now()}-user`,
        role: "user",
        content: customerQuery,
        timestamp: new Date(),
      };

      addMessage(userMessage);
      if (humanActive) {
        return;
      }

      setIsLoading(true);
      dispatch({
        type: 'UPDATE_SIGNALS',
        caseId: LIVE_CASE_ID,
        confidence: liveCase.aiConfidence,
        sentiment: liveCase.sentiment,
        intent: liveCase.intent,
        subject: customerQuery.slice(0, 80),
      });

      try {
        /*
         * ----------------------------------------------------------
         * CALL FASTAPI
         * ----------------------------------------------------------
         */
const response = await apiFetch("/customer/query", {
  method: "POST",
  headers: {
    Accept: "application/json",
    "Content-Type": "application/json",
  },
  body: JSON.stringify({
    message: customerQuery,
    history: messages
      .filter(message => message.sender !== 'system' && message.text.trim())
      .slice(-12)
      .map(message => ({
        role: message.sender === 'customer' ? 'user' : 'assistant',
        text: message.text.slice(0, 4000),
      })),
  }),
});

        if (!response.ok) {
          throw new Error(
            `Backend returned HTTP ${response.status}`,
          );
        }

        const data =
          (await response.json()) as BackendResponse;

        /*
         * ----------------------------------------------------------
         * GET RESULT
         * ----------------------------------------------------------
         *
         * Expected backend:
         *
         * {
         *   "result": {
         *      "generated_response": "...",
         *      "escalation": {
         *         "decision": "ESCALATE",
         *         "reason": "..."
         *      }
         *   }
         * }
         *
         */
        const result =
          data.result ?? data;

        /*
         * ----------------------------------------------------------
         * AI RESPONSE
         * ----------------------------------------------------------
         */
        const generatedResponse =
          typeof result.generated_response ===
          "string"
            ? result.generated_response.trim()
            : "";

        if (!generatedResponse) {
          throw new Error(
            "Backend did not return generated_response.",
          );
        }

        /*
         * Add AI response.
         */
        const assistantMessage: Message = {
          id: `${Date.now()}-assistant`,
          role: "assistant",
          content: generatedResponse,
          timestamp: new Date(),
        };

        addMessage(assistantMessage);

        /*
         * ----------------------------------------------------------
         * ESCALATION
         * ----------------------------------------------------------
         *
         * IMPORTANT:
         *
         * The frontend does NOT calculate or decide
         * whether the issue needs escalation.
         *
         * It simply reads what the backend returned.
         */
        const backendEscalation =
          result.escalation ??
          data.escalation;

        const decision =
          typeof backendEscalation?.decision ===
          "string"
            ? backendEscalation.decision
                .trim()
                .toUpperCase()
            : "";

        /*
         * Backend says:
         *
         * decision: "ESCALATE"
         *
         * => show Contact Human button.
         */
        if (decision === "ESCALATE") {
          setEscalation({
            decision:
              backendEscalation?.decision,
            reason:
              backendEscalation?.reason ||
              "This issue requires human assistance.",
          });
        } else {
          /*
           * Anything other than ESCALATE means
           * don't show the human button.
           */
          setEscalation(null);
        }
      } catch (err) {
        console.error(
          "Support API error:",
          err,
        );

        const errorText =
          err instanceof Error
            ? err.message
            : "Unable to connect to the support backend.";

        setError(errorText);

        const errorMessage: Message = {
          id: `${Date.now()}-error`,
          role: "assistant",
          content:
            "Sorry, I couldn't connect to the support system right now. Please try again.",
          timestamp: new Date(),
        };

        addMessage(errorMessage);
      } finally {
        setIsLoading(false);
      }
    },
    [isLoading, waitingForAgent, humanActive, addMessage, dispatch, messages, liveCase.aiConfidence, liveCase.sentiment, liveCase.intent],
  );

  /*
   * Form submit.
   */
  const handleSubmit = (
    event: FormEvent<HTMLFormElement>,
  ) => {
    event.preventDefault();

    void sendMessage(input);
  };

  /*
   * Quick reply.
   */
  const handleQuickReply = (
    reply: string,
  ) => {
    void sendMessage(reply);
  };

  /*
   * ----------------------------------------------------------
   * CONTACT HUMAN
   * ----------------------------------------------------------
   *
   */
  const handleContactHuman = () => {
    if (!escalation || humanRequested) return;

    dispatch({
      type: 'ESCALATE',
      caseId: LIVE_CASE_ID,
      reason: escalation.reason || 'Customer requested human support',
      category: 'manual_request',
      severity: 'medium',
      aiSummary: liveCase.messages
        .filter(message => message.sender !== 'system')
        .map(message => `${message.sender}: ${message.text}`)
        .join('\n'),
    });

    setEscalation(null);

    const message: Message = {
      id: `${Date.now()}-human`,
      role: "assistant",
      content:
        "I've submitted your request to a human support agent. A specialist will take over from here.",
      timestamp: new Date(),
    };

    addMessage(message);
  };

  /*
   * Continue with AI.
   */
  const handleContinueWithAI = () => {
    setEscalation(null);

    const message: Message = {
      id: `${Date.now()}-continue`,
      role: "assistant",
      content:
        "No problem. I'll continue helping you with AI support.",
      timestamp: new Date(),
    };

    addMessage(message);
  };

  /*
   * New chat.
   */
  const handleNewChat = () => {
    dispatch({ type: 'RESET_LIVE_CASE' });

    setInput("");
    setError(null);
    setEscalation(null);
    setIsLoading(false);
  };

  return (
    <div className="min-h-screen bg-slate-50 flex flex-col">

      {/* ======================================================
          HEADER
      ======================================================= */}
      <header className="bg-white border-b border-slate-200">
        <div className="max-w-5xl mx-auto px-4 py-4 flex items-center justify-between">

          <div>
            <h1 className="text-xl font-bold text-slate-900">
              SupportMind
            </h1>

            <p className="text-xs text-slate-500">
              AI SUPPORT
            </p>
          </div>

          <div className="flex items-center gap-3">

            <div className="hidden sm:block text-right">
              <p className="text-sm font-semibold text-slate-800">
                {liveCase.customerName}
              </p>

              <p className="text-xs text-slate-500">
                {liveCase.customerEmail}
              </p>
            </div>

            <div className="h-10 w-10 rounded-full bg-slate-900 text-white flex items-center justify-center font-semibold">
              {liveCase.customerInitials}
            </div>

          </div>
        </div>
      </header>

      {/* ======================================================
          MAIN
      ======================================================= */}
      <main className="flex-1 w-full max-w-4xl mx-auto px-3 sm:px-6 py-6">

        <div className="bg-white rounded-2xl shadow-sm border border-slate-200 overflow-hidden flex flex-col min-h-[75vh]">

          {/* ==================================================
              CHAT HEADER
          =================================================== */}
          <div className="px-5 py-4 border-b border-slate-200 flex items-center justify-between">

            <div>

              <h2 className="font-semibold text-slate-900">
                {humanActive ? `Chat with ${liveCase.assignedAgent}` : 'Chat with AI'}
              </h2>

              <div className="flex items-center gap-2 mt-1">

                <span
                  className={`h-2 w-2 rounded-full ${
                    humanRequested
                      ? "bg-blue-500"
                      : isLoading
                        ? "bg-yellow-500"
                        : escalation
                          ? "bg-orange-500"
                          : "bg-green-500"
                  }`}
                />

                <span className="text-xs text-slate-500">

                  {humanRequested
                    ? liveCase.status === 'human_active'
                      ? `${liveCase.assignedAgent} is helping you`
                      : "Human agent requested"
                    : isLoading
                      ? "AI is thinking..."
                      : escalation
                        ? "Human assistance available"
                        : "AI Support Online"}

                </span>

              </div>
            </div>

            <button
              type="button"
              onClick={handleNewChat}
              disabled={isLoading || humanRequested}
              className="text-sm px-3 py-2 rounded-lg border border-slate-200 hover:bg-slate-50 transition"
            >
              New Chat
            </button>

          </div>

          {/* ==================================================
              CHAT MESSAGES
          =================================================== */}
          <div
  ref={messagesContainerRef}
  className="flex-1 min-h-0 overflow-y-auto px-4 sm:px-6 py-4 space-y-3"
>


            {messages.map((message) => {

              const isUser =
                message.sender === "customer";

              return (
                <div
                  key={message.id}
                  className={`flex ${
                    isUser
                      ? "justify-end"
                      : "justify-start"
                  }`}
                >

                  <div
                    className={`max-w-[85%] sm:max-w-[75%] rounded-[8px] px-5 py-3 ${
                      isUser
                        ? "bg-slate-900 text-white rounded-br-[2px]"
                        : "bg-slate-100 text-slate-800 rounded-bl-[2px]"
                    }`}
                  >

                    <p className="text-[14px] leading-5 tracking-normal whitespace-pre-wrap break-words">
                      {message.text}
                    </p>

                    <p
                      className={`text-[10px] leading-3 tracking-normal mt-1 text-right ${
                        isUser
                          ? "text-slate-300"
                          : "text-slate-400"
                      }`}
                    >
                      {message.time}
                    </p>

                  </div>
                </div>
              );
            })}

            {/* ==================================================
                TYPING INDICATOR
            =================================================== */}
            {isLoading && (
              <div className="flex justify-start">

                <div className="bg-slate-100 rounded-[8px] rounded-bl-[2px] px-5 py-3">

                  <div className="flex gap-1">

                    <span className="h-2 w-2 rounded-full bg-slate-400 animate-bounce" />

                    <span className="h-2 w-2 rounded-full bg-slate-400 animate-bounce [animation-delay:150ms]" />

                    <span className="h-2 w-2 rounded-full bg-slate-400 animate-bounce [animation-delay:300ms]" />

                  </div>

                </div>
              </div>
            )}

            <div ref={messagesContainerRef} />

          </div>

          {/* ==================================================
              HUMAN ESCALATION CARD
          =================================================== */}

          {escalation &&
            !humanRequested && (
              <div className="border-t border-orange-200 bg-orange-50 px-5 py-4">

                <div className="flex items-start gap-3">

                  <div className="h-9 w-9 rounded-full bg-orange-100 text-orange-700 flex items-center justify-center shrink-0 font-bold">
                    !
                  </div>

                  <div className="flex-1">

                    <h3 className="font-semibold text-orange-900">
                      Human support is available
                    </h3>

                    <p className="text-sm text-orange-800 mt-1">
                      {escalation.reason}
                    </p>

                    <div className="flex gap-2 mt-3 flex-wrap">

                      <button
                        type="button"
                        onClick={
                          handleContactHuman
                        }
                        className="px-4 py-2 rounded-lg bg-orange-600 text-white text-sm font-medium hover:bg-orange-700 transition"
                      >
                        Contact human agent
                      </button>

                      <button
                        type="button"
                        onClick={
                          handleContinueWithAI
                        }
                        className="px-4 py-2 rounded-lg bg-white border border-orange-200 text-orange-800 text-sm font-medium hover:bg-orange-100 transition"
                      >
                        Continue with AI
                      </button>

                    </div>

                  </div>

                </div>

              </div>
            )}

          {/* ==================================================
              HUMAN REQUESTED
          =================================================== */}

          {humanRequested && (
            <div className="border-t border-blue-200 bg-blue-50 px-5 py-4">

              <div className="flex items-center gap-3">

                <div className="h-9 w-9 rounded-full bg-blue-100 text-blue-700 flex items-center justify-center font-bold">
                  ✓
                </div>

                <div>

                  <p className="font-semibold text-blue-900">
                    {humanActive ? 'Human agent connected' : 'Human agent requested'}
                  </p>

                  <p className="text-sm text-blue-800">
                    {humanActive ? 'Connected to human support.' : 'Your conversation has been handed off for human support.'}
                  </p>

                </div>

              </div>

            </div>
          )}

          {/* ==================================================
              QUICK REPLIES
          =================================================== */}

          {!humanRequested &&
            !isLoading &&
            messages.length === 1 && (
              <div className="px-4 pb-3 flex gap-2 flex-wrap border-t border-slate-100 pt-3">

                {quickReplies.map((reply) => (
                  <button
                    key={reply}
                    type="button"
                    onClick={() =>
                      handleQuickReply(reply)
                    }
                    disabled={isLoading}
                    className="px-3 py-2 text-xs font-medium rounded-full border border-slate-200 bg-white hover:bg-slate-50 disabled:opacity-50 transition"
                  >
                    {reply}
                  </button>
                ))}

              </div>
            )}

          {/* ==================================================
              ERROR
          =================================================== */}

          {error && (
            <div className="px-4 pb-3">

              <div className="bg-red-50 border border-red-200 text-red-700 rounded-lg px-3 py-2 text-xs">
                {error}
              </div>

            </div>
          )}

          {/* ==================================================
              INPUT
          =================================================== */}

          <form
            onSubmit={handleSubmit}
            aria-busy={isLoading}
            className="border-t border-slate-200 p-3 sm:p-4"
          >

            <div className="flex items-center gap-2">

              <input
                type="text"
                value={input}
                onChange={(event) =>
                  setInput(event.target.value)
                }
                disabled={
                  isLoading ||
                  waitingForAgent
                }
                placeholder={
                  waitingForAgent
                    ? "Human agent has been requested"
                    : "Type your message..."
                }
                className="min-w-0 flex-1 h-11 rounded-xl border border-slate-200 px-4 text-sm outline-none focus:ring-2 focus:ring-slate-300 transition-opacity disabled:bg-slate-100 disabled:opacity-60 disabled:cursor-not-allowed"
              />

              <button
                type="submit"
                disabled={
                  !input.trim() ||
                  isLoading ||
                  waitingForAgent
                }
                title={waitingForAgent ? 'Waiting for an agent' : isLoading ? 'Waiting for AI response' : !input.trim() ? 'Type a message to send' : 'Send message'}
                className="h-11 min-w-28 shrink-0 px-5 rounded-xl bg-slate-900 text-white text-sm font-medium transition-opacity hover:bg-slate-800 disabled:opacity-50 disabled:hover:bg-slate-900 disabled:cursor-not-allowed"
              >
                {isLoading
                  ? "Waiting..."
                  : "Send"}
              </button>

            </div>

          </form>

        </div>

      </main>
    </div>
  );
}
