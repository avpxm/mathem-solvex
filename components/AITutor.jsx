"use client";
import Link from 'next/link';
import React, { useState, useRef, useEffect } from 'react';
import { Send, X, Bot, Sparkles, Link as LinkIcon } from 'lucide-react';
import { renderMarkdownAndMath } from '@/utils/renderMathSSR';
import MathPreview from './MathPreview';
import api from "@/api";

import styles from './AITutor.module.css';

const INITIAL_WELCOME = {
    role: 'model',
    text: 'Hi! I am Vivek 👋, your AI Tutor for MCA entrance exams powered by **Maarula Classes** — India\'s No. 1 MCA entrance coaching institute.\n\nI can help you with:\n- 📐 **Mathematics** (Calculus, Algebra, Probability…)\n- 💻 **Computer Science** (DSA, DBMS, OS…)\n- 🧠 **Logical Reasoning**\n- 📝 **English**\n\nAsk me any doubt about this question!'
};

const BASE_QUICK_PROMPTS = [
    'Step-by-step solution',
    'Shortcut / exam trick',
    'Key formula used',
    'Why are other options wrong?',
];

const API_BASE = process.env.NEXT_PUBLIC_API_BASE_URL || 'http://localhost:3001';

const OUT_OF_SCOPE_RESPONSE = `Hi! I am an AI bot trained to help you with **NIMCET, CUET, and MCA entrance related questions**. \n\nYour question is out of my expertise as I have not been trained on that yet. However, I am still learning so that I can help you in a better way, so please ask me questions related to these entrance exams! I am upgrading myself to help you in all areas. \n\nIf you think this is a mistake, you can email Vivek to increase the training data and include this topic also. ✉️`;

const normalizeOutOfScope = (text = '') => {
    const isOutOfScope =
        text.includes('typical scope') ||
        text.includes('outside the typical scope') ||
        text.includes('help only with MCA') ||
        text.includes('LeetCode');
    return isOutOfScope ? OUT_OF_SCOPE_RESPONSE : text;
};

const AITutor = ({ questionId, question, selectedOptionLabel = null, isWrongAttempt = false }) => {
    const [isOpen, setIsOpen] = useState(false);
    const [input, setInput] = useState('');
    const [messages, setMessages] = useState([INITIAL_WELCOME]);
    const [loading, setLoading] = useState(false);
    const scrollRef = useRef(null);
    const inputRef = useRef(null);

    // Reset chat when switching to a different question (e.g. in Test Review Mode)
    useEffect(() => {
        setMessages([INITIAL_WELCOME]);
        setInput('');
    }, [questionId]);

    // Auto-scroll to bottom of chat
    useEffect(() => {
        if (scrollRef.current) {
            scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
        }
    }, [messages, isOpen]);

    // Auto-focus input when chat opens
    useEffect(() => {
        if (isOpen && inputRef.current) {
            setTimeout(() => inputRef.current?.focus(), 100);
        }
    }, [isOpen]);

    // Lock body scroll when chat is open on mobile
    useEffect(() => {
        if (isOpen && window.innerWidth <= 480) {
            document.body.style.overflow = 'hidden';
        } else {
            document.body.style.overflow = '';
        }
        return () => { document.body.style.overflow = ''; };
    }, [isOpen]);

    const handleSend = async (overrideText = null) => {
        const textToSend = typeof overrideText === 'string' ? overrideText.trim() : input.trim();
        if (!textToSend || loading) return;

        const userMsg = { role: 'user', text: textToSend };
        setMessages(prev => [...prev, userMsg]);
        if (typeof overrideText !== 'string') setInput('');
        setLoading(true);

        try {
            const history = messages
                .filter(m => m.role === 'user' || m.role === 'model')
                .slice(1)
                .map(m => ({
                    role: m.role,
                    parts: [{ text: m.text }]
                }));

            const questionContext = question ? {
                questionText: question.questionText,
                options: question.options,
                explanationText: question.explanationText,
                subject: question.subject,
                topic: question.topic,
                exam: question.exam,
                year: question.year,
                difficulty: question.difficulty,
            } : null;

            const payload = {
                message: userMsg.text,
                questionId: questionId,
                history: history,
                questionContext: questionContext,
            };

            let usedStreaming = false;

            if (typeof window !== 'undefined' && typeof fetch === 'function') {
                const streamRes = await fetch(`${API_BASE}/api/ai/chat/stream`, {
                    method: 'POST',
                    headers: {
                        'Content-Type': 'application/json',
                        Accept: 'text/event-stream',
                    },
                    body: JSON.stringify(payload),
                });

                if (
                    streamRes.ok &&
                    streamRes.body &&
                    streamRes.headers.get('content-type')?.includes('text/event-stream')
                ) {
                    usedStreaming = true;
                    const reader = streamRes.body.getReader();
                    const decoder = new TextDecoder();
                    let buffer = '';
                    let accumulated = '';
                    let streamAddedBubble = false;
                    let finalRelatedIds = [];
                    let finalRelatedQuestions = [];

                    const applyAccumulated = (rawText) => {
                        const finalText = normalizeOutOfScope(rawText);
                        setMessages((prev) => {
                            if (!streamAddedBubble) {
                                streamAddedBubble = true;
                                return [...prev, { role: 'model', text: finalText, isStreaming: true }];
                            }
                            const next = [...prev];
                            next[next.length - 1] = { role: 'model', text: finalText, isStreaming: true };
                            return next;
                        });
                    };

                    while (true) {
                        const { value, done } = await reader.read();
                        if (done) break;
                        buffer += decoder.decode(value, { stream: true });
                        const frames = buffer.split('\n\n');
                        buffer = frames.pop() || '';

                        for (const frame of frames) {
                            const lines = frame.split('\n');
                            let evtName = 'message';
                            let dataStr = '';
                            for (const line of lines) {
                                if (line.startsWith('event:')) evtName = line.slice(6).trim();
                                else if (line.startsWith('data:')) dataStr += line.slice(5).trim();
                            }
                            if (!dataStr) continue;
                            try {
                                const parsed = JSON.parse(dataStr);
                                if (evtName === 'chunk' && parsed.delta) {
                                    accumulated += parsed.delta;
                                    applyAccumulated(accumulated);
                                } else if (evtName === 'done') {
                                    finalRelatedIds = parsed.relatedIds || [];
                                    finalRelatedQuestions = parsed.relatedQuestions || [];
                                } else if (evtName === 'error') {
                                    throw new Error(parsed.message || 'Streaming error');
                                }
                            } catch (parseErr) {
                                if (evtName === 'error') throw parseErr;
                            }
                        }
                    }

                    const normalizedFinal = normalizeOutOfScope(accumulated);
                    setMessages((prev) => {
                        const next = [...prev];
                        if (streamAddedBubble && next[next.length - 1]?.role === 'model') {
                            next[next.length - 1] = { role: 'model', text: normalizedFinal };
                        } else if (normalizedFinal) {
                            next.push({ role: 'model', text: normalizedFinal });
                        }
                        if (finalRelatedQuestions.length > 0 || finalRelatedIds.length > 0) {
                            next.push({
                                role: 'system',
                                isLinks: true,
                                ids: finalRelatedIds,
                                questions: finalRelatedQuestions,
                            });
                        }
                        return next;
                    });
                }
            }

            if (!usedStreaming) {
                const res = await api.post('/ai/chat', payload);
                const responseText = normalizeOutOfScope(res.data.text || '');
                setMessages(prev => [...prev, { role: 'model', text: responseText }]);

                if (res.data.relatedQuestions?.length > 0 || res.data.relatedIds?.length > 0) {
                    setMessages(prev => [...prev, {
                        role: 'system',
                        isLinks: true,
                        ids: res.data.relatedIds || [],
                        questions: res.data.relatedQuestions || [],
                    }]);
                }
            }

        } catch (err) {
            console.error("AI Chat Error:", err.response?.data || err.message);
            setMessages(prev => [...prev, {
                role: 'model',
                text: "Hey there! I'm just doing a bit of self-improvement so I can help you even better. Please try again after sometime. 🔧"
            }]);
        } finally {
            setLoading(false);
        }
    };

    const handleKeyDown = (e) => {
        if (e.key === 'Enter' && !e.shiftKey) {
            e.preventDefault();
            e.stopPropagation();
            handleSend();
        }
    };

    // Render message content based on role
    const renderMessageContent = (m) => {
        if (m.role === 'model') {
            return (
                <div 
                    className={styles.markdownContent}
                    dangerouslySetInnerHTML={{ __html: renderMarkdownAndMath(m.text) }}
                />
            );
        }
        // User messages — plain text
        return <span>{m.text}</span>;
    };

    return (
        <>
            {/* Floating Launcher Button */}
            {!isOpen && (
                <button className={styles.launcher} onClick={() => setIsOpen(true)}>
                    <Sparkles size={20} />
                    <span>Ask AI Tutor</span>
                </button>
            )}

            {/* Chat Window */}
            {isOpen && (
                <div className={styles.chatWindow}>
                    <div className={styles.header}>
                        <div className={styles.title}>
                            <Bot size={20} /> Vivek — AI Tutor
                        </div>
                        <button onClick={() => setIsOpen(false)} className={styles.closeBtn}>
                            <X size={20} />
                        </button>
                    </div>

                    <div className={styles.messages} ref={scrollRef}>
                        {messages.map((m, i) => {
                            if (m.isLinks) {
                                const richCards = Array.isArray(m.questions) ? m.questions : [];
                                return (
                                    <div key={i} className={styles.relatedBox}>
                                        <span className={styles.relatedLabel}>Similar PYQs for Practice:</span>
                                        {richCards.length > 0 ? (
                                            <div className={styles.relatedCardList}>
                                                {richCards.map((rq) => (
                                                    <Link href={`/question/${rq._id}`} key={rq._id} className={styles.relatedCard}>
                                                        <div className={styles.relatedCardMeta}>
                                                            {[rq.exam, rq.year, rq.topic || rq.subject].filter(Boolean).join(' · ')}
                                                        </div>
                                                        <div className={styles.relatedCardText}>
                                                            <MathPreview latexString={rq.questionText || `Question #${rq.questionNumber || ''}`} />
                                                        </div>
                                                    </Link>
                                                ))}
                                            </div>
                                        ) : (
                                            m.ids.map(id => (
                                                <Link href={`/question/${id}`} key={id} className={styles.relatedLink}>
                                                    <LinkIcon size={12} /> View Related Question
                                                </Link>
                                            ))
                                        )}
                                    </div>
                                );
                            }
                            return (
                                <div key={i} className={`${styles.message} ${styles[m.role]}`}>
                                    {renderMessageContent(m)}
                                </div>
                            );
                        })}

                        {loading && (
                            <div className={`${styles.message} ${styles.model}`}>
                                <span className={styles.typingDot}></span>
                                <span className={styles.typingDot}></span>
                                <span className={styles.typingDot}></span>
                            </div>
                        )}
                    </div>

                    <div className={styles.quickPrompts} role="group" aria-label="Quick doubt prompts">
                        {isWrongAttempt && selectedOptionLabel && (
                            <button
                                type="button"
                                className={`${styles.quickChip} ${styles.quickChipWarn}`}
                                disabled={loading}
                                onClick={() => handleSend(`Why is Option ${selectedOptionLabel} wrong and what is the correct approach?`)}
                            >
                                Why was {selectedOptionLabel} wrong?
                            </button>
                        )}
                        {BASE_QUICK_PROMPTS.map((prompt) => (
                            <button
                                key={prompt}
                                type="button"
                                className={styles.quickChip}
                                disabled={loading}
                                onClick={() => handleSend(prompt)}
                            >
                                {prompt}
                            </button>
                        ))}
                    </div>

                    <div className={styles.inputArea}>
                        <input
                            ref={inputRef}
                            value={input}
                            onChange={(e) => setInput(e.target.value)}
                            onKeyDown={handleKeyDown}
                            placeholder="Ask a doubt about this question..."
                            disabled={loading}
                        />
                        <button
                            onClick={() => handleSend()}
                            disabled={loading || !input.trim()}
                        >
                            <Send size={18} />
                        </button>
                    </div>
                </div>
            )}
        </>
    );
};

export default AITutor;