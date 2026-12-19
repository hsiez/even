import "../components.css";
import React from "react";
import { useRef, useLayoutEffect } from "react";
export function Conversation({
  messages = [],
  label = "Session conversation",
  renderMessage,
  renderMessageActions,
  emptyContent,
  headingLevel = 3,
  appearance = "default",
}) {
  const Heading = `h${headingLevel}`;
  const ref = useRef(null);
  const contentRef = useRef(null);
  const viewport = useRef(null);

  const unique = [
    ...new Map(messages.map((message) => [message.id, message])).values(),
  ];
  useLayoutEffect(() => {
    const log = ref.current;
    const content = contentRef.current;
    let geometry;
    let following = true;
    let reading;
    const atBottom = () =>
      log.scrollHeight - log.clientHeight - log.scrollTop < 8;
    function releaseReading() {
      reading = undefined;
      content.style.removeProperty("padding-block-end");
      log.style.removeProperty("overflow-anchor");
    }
    function onActivity() {
      if (
        reading &&
        (!reading.trigger.isConnected ||
          !reading.trigger.getClientRects().length)
      )
        releaseReading();
      if (reading) {
        const top =
          log.scrollTop +
          reading.trigger.getBoundingClientRect().top -
          log.getBoundingClientRect().top -
          reading.offset;
        const previousSpace =
          Number.parseFloat(content.style.paddingBlockEnd) || 0;
        const space = Math.max(
          0,
          Math.ceil(
            top + log.clientHeight - (log.scrollHeight - previousSpace),
          ),
        );
        if (space !== previousSpace)
          content.style.paddingBlockEnd = `${space}px`;
        log.scrollTop = top;
        reading.scrollTop = log.scrollTop;
      } else if (following) {
        log.scrollTop = log.scrollHeight;
      }
      geometry = {
        scrollHeight: log.scrollHeight,
        clientHeight: log.clientHeight,
      };
    }
    onActivity();
    viewport.current = {
      capture(target) {
        const trigger = target.closest?.("[data-disclosure-trigger]");
        if (!trigger || !log.contains(trigger)) return;
        following = false;
        reading = {
          trigger,
          offset:
            trigger.getBoundingClientRect().top -
            log.getBoundingClientRect().top,
          scrollTop: log.scrollTop,
        };
        log.style.overflowAnchor = "none";
      },
      scroll() {
        if (
          typeof ResizeObserver !== "undefined" &&
          geometry &&
          (log.scrollHeight !== geometry.scrollHeight ||
            log.clientHeight !== geometry.clientHeight)
        )
          return;
        if (reading && Math.abs(log.scrollTop - reading.scrollTop) < 1) return;
        if (reading) releaseReading();
        following = atBottom();
      },
      wheel(event) {
        if (!reading) return;
        releaseReading();
        following = event.deltaY > 0 && atBottom();
      },
      touch() {
        if (!reading) return;
        releaseReading();
        following = false;
      },
      key(event) {
        if (
          !reading ||
          event.target.isContentEditable ||
          event.target.closest("input, textarea, select")
        )
          return;
        if (
          ![
            "ArrowUp",
            "ArrowDown",
            "PageUp",
            "PageDown",
            "Home",
            "End",
          ].includes(event.key) &&
          !(event.key === " " && event.target === log)
        )
          return;
        releaseReading();
        following =
          ["ArrowDown", "PageDown", "End", " "].includes(event.key) &&
          atBottom();
      },
    };

    const mutations = new MutationObserver(onActivity);
    mutations.observe(content, {
      childList: true,
      subtree: true,
      characterData: true,
      attributes: true,
      attributeFilter: ["aria-expanded", "hidden"],
    });
    let previous = content.getBoundingClientRect();
    const resize =
      typeof ResizeObserver === "undefined"
        ? null
        : new ResizeObserver(() => {
            const next = content.getBoundingClientRect();
            if (
              next.width !== previous.width ||
              next.height !== previous.height ||
              log.clientHeight !== geometry.clientHeight
            )
              onActivity();
            previous = next;
          });
    resize?.observe(content);
    resize?.observe(log);
    return () => {
      mutations.disconnect();
      resize?.disconnect();
      releaseReading();
      viewport.current = null;
    };
  }, []);
  return (
    <section
      className="eve-lens-conversation"
      data-appearance={appearance}
      aria-label={label}
    >
      <div
        ref={ref}
        role="log"
        aria-label="Messages"
        aria-live="off"
        aria-busy={(!unique.length && !!emptyContent) || undefined}
        tabIndex={0}
        onClickCapture={(event) => viewport.current?.capture(event.target)}
        onScroll={() => viewport.current?.scroll()}
        onWheel={(event) => viewport.current?.wheel(event)}
        onTouchMove={() => viewport.current?.touch()}
        onKeyDown={(event) => viewport.current?.key(event)}
      >
        {!unique.length && emptyContent}
        <ol ref={contentRef}>
          {unique.map((message) => (
            <li key={message.id} data-role={message.role}>
              <article aria-label={`${message.role} message`}>
                <Heading
                  className={`eve-lens-conversation-author${appearance === "chat" ? " eve-lens-visually-hidden" : ""}`}
                >
                  {appearance === "chat"
                    ? message.role === "user"
                      ? "You"
                      : "Agent"
                    : message.role}
                </Heading>
                {renderMessage ? (
                  renderMessage(message)
                ) : (
                  <p>{message.content}</p>
                )}
                {renderMessageActions
                  ? renderMessageActions(message)
                  : message.executionAction}
              </article>
            </li>
          ))}
        </ol>
      </div>
    </section>
  );
}
