"use client";

import { useState, useEffect, useMemo } from "react";
import {
  StorageMode,
  compressImageToDataUrl,
  filterLocalNotesForAccount,
  getScreenshotUrl,
  loadLocalAccounts,
  loadLocalChallenge,
  loadLocalNotesAll,
  loadLocalTrades,
  saveLocalAccounts,
  saveLocalChallenge,
  saveLocalNotesAll,
  saveLocalTrades,
} from "@/lib/browser-storage";

type Trade = {
  id: string;
  accountId?: string;
  pair: string;
  date: string;
  pnl: number;
  rr?: string;
  lotSize?: string;
  notes: string;
  screenshot: string;
  week: string;
  createdAt: string;
};

type ChallengeSettings = {
  initialBalance: number;
  maxDailyLossPercent: number;
  maxOverallLossPercent: number;
  profitTargetPercent: number;
};

type Account = {
  id: string;
  name: string;
  initialBalance: number;
  maxDailyLossPercent: number;
  maxOverallLossPercent: number;
  profitTargetPercent: number;
  status: "active" | "breached" | "passed" | "archived";
  createdAt: string;
  breachedAt?: string;
  notes?: string;
};

type WeeklyNote = {
  week: string;
  accountId?: string;
  content: string;
  mistakes: string;
  wins: string;
  rulesAdherence: string;
  tags: string[];
  updatedAt: string;
};

const SUGGESTED_TAGS = [
  "Strict Discipline",
  "SL Too Tight",
  "FOMO Entry",
  "Clean Pinbar",
  "News Volatility",
  "Overtrading",
  "Great R:R",
  "Patience / Waited for Retest",
  "Liquidity Sweep",
  "Revenge Trade Avoided"
];

export default function Home() {
  const [trades, setTrades] = useState<Trade[]>([]);
  const [allTrades, setAllTrades] = useState<Trade[]>([]);
  const [loading, setLoading] = useState(true);
  const [challenge, setChallenge] = useState<ChallengeSettings | null>(null);

  // Accounts State
  const [accounts, setAccounts] = useState<Account[]>([]);
  const [activeAccountId, setActiveAccountId] = useState<string>("acc_1");
  const [showAccountDropdown, setShowAccountDropdown] = useState(false);
  const [showResetAccountModal, setShowResetAccountModal] = useState(false);

  // New Account Form State
  const [newAccountName, setNewAccountName] = useState("");
  const [newAccountBalance, setNewAccountBalance] = useState("5000");
  const [newAccountDailyLoss, setNewAccountDailyLoss] = useState("5");
  const [newAccountOverallLoss, setNewAccountOverallLoss] = useState("10");
  const [newAccountProfitTarget, setNewAccountProfitTarget] = useState("8");
  const [markPreviousBreached, setMarkPreviousBreached] = useState(true);
  const [isCreatingAccount, setIsCreatingAccount] = useState(false);

  // Section Navigation: 'weekly' | 'calendar' | 'all-trades' | 'challenge'
  const [activeSection, setActiveSection] = useState<"weekly" | "calendar" | "all-trades" | "challenge">("weekly");
  const [allTradesViewMode, setAllTradesViewMode] = useState<"cards" | "table">("cards");

  // Calendar State
  const [calendarMonth, setCalendarMonth] = useState<Date>(new Date());
  const [selectedCalendarDate, setSelectedCalendarDate] = useState<string | null>(null);
  const [showDayDetailsModal, setShowDayDetailsModal] = useState(false);
  const [calendarAccountFilter, setCalendarAccountFilter] = useState<string>("all");

  // Modals state
  const [showModal, setShowModal] = useState(false);
  const [showChallengeSettings, setShowChallengeSettings] = useState(false);
  const [showRulesModal, setShowRulesModal] = useState(false);
  const [showLotCalc, setShowLotCalc] = useState(false);
  const [showNotesModal, setShowNotesModal] = useState(false);
  const [tradeToDelete, setTradeToDelete] = useState<Trade | null>(null);
  const [activeLightboxTrade, setActiveLightboxTrade] = useState<Trade | null>(null);
  const [editingTradeId, setEditingTradeId] = useState<string | null>(null);
  const [storageMode, setStorageMode] = useState<StorageMode>("filesystem");
  const [showStorageBanner, setShowStorageBanner] = useState(true);
  const [tradeError, setTradeError] = useState<string | null>(null);
  const [tradeWarning, setTradeWarning] = useState<string | null>(null);
  const [isSavingTrade, setIsSavingTrade] = useState(false);

  // Trade Form state
  const [pair, setPair] = useState("");
  const [date, setDate] = useState("");
  const [pnl, setPnl] = useState("");
  const [rr, setRr] = useState("");
  const [lotSize, setLotSize] = useState("");
  const [notes, setNotes] = useState("");
  const [screenshot, setScreenshot] = useState<File | null>(null);

  // Filter state for All Trades
  const [searchTerm, setSearchTerm] = useState("");
  const [outcomeFilter, setOutcomeFilter] = useState<"all" | "win" | "loss">("all");
  const [sortBy, setSortBy] = useState<"date-desc" | "date-asc" | "pnl-desc" | "pnl-asc">("date-desc");

  // Weekly Section State
  const [selectedWeek, setSelectedWeek] = useState<string>("");
  const [weeklyNotes, setWeeklyNotes] = useState<Record<string, WeeklyNote>>({});
  const [activeNoteWeek, setActiveNoteWeek] = useState<string>("");
  const [noteContent, setNoteContent] = useState("");
  const [noteMistakes, setNoteMistakes] = useState("");
  const [noteWins, setNoteWins] = useState("");
  const [noteRules, setNoteRules] = useState("Followed Rules 100%");
  const [noteTags, setNoteTags] = useState<string[]>([]);
  const [noteSaving, setNoteSaving] = useState(false);
  const [noteSavedFeedback, setNoteSavedFeedback] = useState(false);

  // Lot Size Calculator State
  const [calcAccount, setCalcAccount] = useState<string>("5000");
  const [calcRiskPercent, setCalcRiskPercent] = useState<string>("1");
  const [calcRiskAmount, setCalcRiskAmount] = useState<string>("50");
  const [calcTP, setCalcTP] = useState<string>("400");
  const [calcSL, setCalcSL] = useState<string>("380");
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    fetchAccountsInitial();
  }, []);

  const applyLocalTrades = (accId: string) => {
    const all = loadLocalTrades();
    const active = all.filter((t) => (t.accountId || "acc_1") === accId);
    setAllTrades(all);
    setTrades(active);
    const weeks = Array.from(new Set(active.map((t) => t.week))).sort((a, b) =>
      b.localeCompare(a)
    );
    setSelectedWeek(weeks.length > 0 ? weeks[0] : "");
    setLoading(false);
  };

  const applyLocalChallenge = (acc?: Account) => {
    const nextChallenge = acc
      ? {
          initialBalance: acc.initialBalance,
          maxDailyLossPercent: acc.maxDailyLossPercent,
          maxOverallLossPercent: acc.maxOverallLossPercent,
          profitTargetPercent: acc.profitTargetPercent,
        }
      : loadLocalChallenge();
    setChallenge(nextChallenge);
    setCalcAccount(nextChallenge.initialBalance.toString());
    setCalcRiskAmount(((nextChallenge.initialBalance * 1) / 100).toFixed(2));
  };

  const fetchAccountsInitial = async () => {
    try {
      const res = await fetch("/api/accounts");
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const data = await res.json();

      if (data.storageMode === "local-browser") {
        setStorageMode("local-browser");
        const localData = loadLocalAccounts();
        setAccounts(localData.accounts);
        setActiveAccountId(localData.activeAccountId);
        const activeAcc = localData.accounts.find(
          (a) => a.id === localData.activeAccountId
        );
        applyLocalChallenge(activeAcc);
        applyLocalTrades(localData.activeAccountId);
        setWeeklyNotes(
          filterLocalNotesForAccount(loadLocalNotesAll(), localData.activeAccountId)
        );
        return;
      }

      if (data.storageMode) {
        setStorageMode(data.storageMode);
      }

      if (data.accounts && data.accounts.length > 0) {
        setAccounts(data.accounts);
        const curActiveId = data.activeAccountId || data.accounts[0].id;
        setActiveAccountId(curActiveId);
        fetchTrades(curActiveId);
        fetchWeeklyNotes(curActiveId);

        const activeAcc = data.accounts.find((a: Account) => a.id === curActiveId);
        if (activeAcc) {
          setChallenge({
            initialBalance: activeAcc.initialBalance,
            maxDailyLossPercent: activeAcc.maxDailyLossPercent,
            maxOverallLossPercent: activeAcc.maxOverallLossPercent,
            profitTargetPercent: activeAcc.profitTargetPercent,
          });
          setCalcAccount(activeAcc.initialBalance.toString());
          setCalcRiskAmount(((activeAcc.initialBalance * 1) / 100).toFixed(2));
        }
      } else {
        fetchTrades("acc_1");
        fetchChallenge();
        fetchWeeklyNotes("acc_1");
      }
    } catch (err) {
      console.error("Failed to fetch accounts", err);
      fetchTrades("acc_1");
      fetchChallenge();
      fetchWeeklyNotes("acc_1");
    }
  };

  const handleSwitchAccount = async (accId: string) => {
    setShowAccountDropdown(false);
    if (storageMode === "local-browser") {
      const localData = loadLocalAccounts();
      if (!localData.accounts.some((a) => a.id === accId)) return;
      localData.activeAccountId = accId;
      saveLocalAccounts(localData);
      setActiveAccountId(accId);
      setAccounts(localData.accounts);
      applyLocalTrades(accId);
      setWeeklyNotes(filterLocalNotesForAccount(loadLocalNotesAll(), accId));
      const switched = localData.accounts.find((a) => a.id === accId);
      if (switched) applyLocalChallenge(switched);
      return;
    }

    try {
      const res = await fetch("/api/accounts", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ activeAccountId: accId }),
      });
      if (res.ok) {
        const data = await res.json();
        setActiveAccountId(accId);
        setAccounts(data.accounts);
        fetchTrades(accId);
        fetchWeeklyNotes(accId);
        const switched = data.accounts.find((a: Account) => a.id === accId);
        if (switched) {
          setChallenge({
            initialBalance: switched.initialBalance,
            maxDailyLossPercent: switched.maxDailyLossPercent,
            maxOverallLossPercent: switched.maxOverallLossPercent,
            profitTargetPercent: switched.profitTargetPercent,
          });
          setCalcAccount(switched.initialBalance.toString());
          setCalcRiskAmount(((switched.initialBalance * 1) / 100).toFixed(2));
        }
      }
    } catch (e) {
      console.error("Error switching account", e);
    }
  };

  const handleCreateAccount = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsCreatingAccount(true);
    try {
      const balanceNum = parseFloat(newAccountBalance) || 5000;
      const accountName =
        newAccountName.trim() ||
        `Account #${accounts.length + 1} (${balanceNum >= 1000 ? balanceNum / 1000 + "K" : "$" + balanceNum})`;

      if (storageMode === "local-browser") {
        const localData = loadLocalAccounts();
        if (markPreviousBreached && localData.activeAccountId) {
          const prevAcc = localData.accounts.find(
            (a) => a.id === localData.activeAccountId
          );
          if (prevAcc && prevAcc.status === "active") {
            prevAcc.status = "breached";
            prevAcc.breachedAt = new Date().toISOString();
          }
        }
        const newAccount: Account = {
          id: `acc_${Date.now()}`,
          name: accountName,
          initialBalance: balanceNum,
          maxDailyLossPercent: parseFloat(newAccountDailyLoss) || 5,
          maxOverallLossPercent: parseFloat(newAccountOverallLoss) || 10,
          profitTargetPercent: parseFloat(newAccountProfitTarget) || 8,
          status: "active",
          createdAt: new Date().toISOString(),
        };
        localData.accounts.unshift(newAccount);
        localData.activeAccountId = newAccount.id;
        saveLocalAccounts(localData);
        setAccounts(localData.accounts);
        setActiveAccountId(newAccount.id);
        setShowResetAccountModal(false);
        setNewAccountName("");
        applyLocalTrades(newAccount.id);
        setWeeklyNotes(
          filterLocalNotesForAccount(loadLocalNotesAll(), newAccount.id)
        );
        applyLocalChallenge(newAccount);
        return;
      }

      const res = await fetch("/api/accounts", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: accountName,
          initialBalance: balanceNum,
          maxDailyLossPercent: parseFloat(newAccountDailyLoss) || 5,
          maxOverallLossPercent: parseFloat(newAccountOverallLoss) || 10,
          profitTargetPercent: parseFloat(newAccountProfitTarget) || 8,
          markPreviousBreached,
        }),
      });
      if (res.ok) {
        const data = await res.json();
        setAccounts(data.accounts);
        setActiveAccountId(data.activeAccountId);
        setShowResetAccountModal(false);
        setNewAccountName("");
        fetchTrades(data.activeAccountId);
        fetchWeeklyNotes(data.activeAccountId);
        if (data.account) {
          setChallenge({
            initialBalance: data.account.initialBalance,
            maxDailyLossPercent: data.account.maxDailyLossPercent,
            maxOverallLossPercent: data.account.maxOverallLossPercent,
            profitTargetPercent: data.account.profitTargetPercent,
          });
          setCalcAccount(data.account.initialBalance.toString());
          setCalcRiskAmount(((data.account.initialBalance * 1) / 100).toFixed(2));
        }
      }
    } catch (e) {
      console.error("Error creating new account", e);
    } finally {
      setIsCreatingAccount(false);
    }
  };

  const fetchChallenge = async () => {
    try {
      const res = await fetch("/api/challenge");
      const data = await res.json();
      setChallenge(data);
      if (data && data.initialBalance) {
        setCalcAccount(data.initialBalance.toString());
        setCalcRiskAmount(((data.initialBalance * 1) / 100).toFixed(2));
      }
    } catch (error) {
      console.error("Failed to fetch challenge", error);
    }
  };

  const fetchTrades = async (accId?: string) => {
    const targetId = accId || activeAccountId;
    if (storageMode === "local-browser") {
      applyLocalTrades(targetId);
      return;
    }
    try {
      const [resActive, resAll] = await Promise.all([
        fetch(`/api/trades?accountId=${targetId}`),
        fetch(`/api/trades?accountId=all`),
      ]);
      const dataActive = await resActive.json();
      const dataAll = await resAll.json();

      if (dataActive.storageMode === "local-browser") {
        setStorageMode("local-browser");
        applyLocalTrades(targetId);
        return;
      }

      if (dataActive.trades) {
        setTrades(dataActive.trades);
        const weeks = Array.from(new Set(dataActive.trades.map((t: Trade) => t.week))).sort((a: any, b: any) => b.localeCompare(a));
        if (weeks.length > 0) {
          setSelectedWeek(weeks[0] as string);
        } else {
          setSelectedWeek("");
        }
      }

      if (dataAll.trades) {
        setAllTrades(dataAll.trades);
      }
    } catch (error) {
      console.error("Failed to fetch trades", error);
    } finally {
      setLoading(false);
    }
  };

  const fetchWeeklyNotes = async (accId?: string) => {
    const targetId = accId || activeAccountId;
    if (storageMode === "local-browser") {
      setWeeklyNotes(filterLocalNotesForAccount(loadLocalNotesAll(), targetId));
      return;
    }
    try {
      const res = await fetch(`/api/notes?accountId=${targetId}`);
      const data = await res.json();
      if (data.storageMode === "local-browser") {
        setStorageMode("local-browser");
        setWeeklyNotes(filterLocalNotesForAccount(loadLocalNotesAll(), targetId));
        return;
      }
      if (data.notes) {
        setWeeklyNotes(data.notes);
      }
    } catch (error) {
      console.error("Failed to fetch weekly notes", error);
    }
  };

  const getWeekNumber = (d: Date) => {
    d = new Date(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()));
    d.setUTCDate(d.getUTCDate() + 4 - (d.getUTCDay() || 7));
    const yearStart = new Date(Date.UTC(d.getUTCFullYear(), 0, 1));
    const weekNo = Math.ceil((((d.getTime() - yearStart.getTime()) / 86400000) + 1) / 7);
    return `${d.getUTCFullYear()}-W${weekNo}`;
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setTradeError(null);
    setTradeWarning(null);

    const parsedPnl = parseFloat(pnl);
    if (!pair.trim() || !date || isNaN(parsedPnl)) {
      setTradeError("Please enter a valid pair, date, and P&L amount.");
      return;
    }

    const week = getWeekNumber(new Date(date));
    setIsSavingTrade(true);

    try {
      if (storageMode === "local-browser") {
        const localTrades = loadLocalTrades();
        let screenshotData = "";
        if (editingTradeId) {
          const existing = localTrades.find((t) => t.id === editingTradeId);
          screenshotData = existing?.screenshot || "";
        }
        if (screenshot) {
          try {
            screenshotData = await compressImageToDataUrl(screenshot);
          } catch {
            setTradeError("Could not read screenshot image. Try a different file or save without it.");
            return;
          }
        }

        if (editingTradeId) {
          const idx = localTrades.findIndex((t) => t.id === editingTradeId);
          if (idx === -1) {
            setTradeError("Trade not found.");
            return;
          }
          localTrades[idx] = {
            ...localTrades[idx],
            accountId: localTrades[idx].accountId || activeAccountId,
            pair: pair.toUpperCase(),
            date,
            pnl: parsedPnl,
            rr,
            lotSize,
            notes,
            screenshot: screenshotData,
            week,
          };
        } else {
          localTrades.unshift({
            id: Date.now().toString(),
            accountId: activeAccountId,
            pair: pair.toUpperCase(),
            date,
            pnl: parsedPnl,
            rr,
            lotSize,
            notes,
            screenshot: screenshotData,
            week,
            createdAt: new Date().toISOString(),
          });
        }

        const saved = saveLocalTrades(localTrades);
        if (!saved.ok) {
          setTradeError(saved.error);
          return;
        }

        setShowModal(false);
        setEditingTradeId(null);
        setPair("");
        setDate("");
        setPnl("");
        setRr("");
        setLotSize("");
        setNotes("");
        setScreenshot(null);
        applyLocalTrades(activeAccountId);
        return;
      }

      const formData = new FormData();
      formData.append("accountId", activeAccountId);
      formData.append("pair", pair.toUpperCase());
      formData.append("date", date);
      formData.append("pnl", pnl);
      formData.append("rr", rr);
      formData.append("lotSize", lotSize);
      formData.append("notes", notes);
      formData.append("week", week);
      if (screenshot) {
        formData.append("screenshot", screenshot);
      }

      const url = editingTradeId ? `/api/trades/${editingTradeId}` : "/api/trades";
      const method = editingTradeId ? "PUT" : "POST";

      const res = await fetch(url, {
        method,
        body: formData,
      });

      const data = await res.json().catch(() => ({}));

      if (!res.ok) {
        setTradeError(data.error || `Failed to save trade (HTTP ${res.status}).`);
        return;
      }

      if (data.warning) {
        setTradeWarning(data.warning);
      }

      setShowModal(false);
      setEditingTradeId(null);
      setPair("");
      setDate("");
      setPnl("");
      setRr("");
      setLotSize("");
      setNotes("");
      setScreenshot(null);
      fetchTrades(activeAccountId);
    } catch (error) {
      console.error("Error submitting trade", error);
      setTradeError("Network error while saving trade. Please try again.");
    } finally {
      setIsSavingTrade(false);
    }
  };

  const openEditModal = (trade: Trade) => {
    setTradeError(null);
    setEditingTradeId(trade.id);
    setPair(trade.pair);
    setDate(trade.date);
    setPnl(trade.pnl.toString());
    setRr(trade.rr || "");
    setLotSize(trade.lotSize || "");
    setNotes(trade.notes || "");
    setScreenshot(null);
    setShowModal(true);
  };

  const handleDeleteTrade = async () => {
    if (!tradeToDelete) return;
    if (storageMode === "local-browser") {
      const updated = loadLocalTrades().filter((t) => t.id !== tradeToDelete.id);
      saveLocalTrades(updated);
      setTradeToDelete(null);
      applyLocalTrades(activeAccountId);
      return;
    }
    try {
      const res = await fetch(`/api/trades/${tradeToDelete.id}`, {
        method: "DELETE",
      });
      if (res.ok) {
        setTradeToDelete(null);
        fetchTrades(activeAccountId);
      }
    } catch (error) {
      console.error("Error deleting trade:", error);
    }
  };

  // Notes Modal Handling
  const openNotesModalForWeek = (weekId?: string) => {
    const targetWeek = weekId || selectedWeek || availableWeeks[0] || getWeekNumber(new Date());
    setActiveNoteWeek(targetWeek);
    const existing = weeklyNotes[targetWeek];
    if (existing) {
      setNoteContent(existing.content || "");
      setNoteMistakes(existing.mistakes || "");
      setNoteWins(existing.wins || "");
      setNoteRules(existing.rulesAdherence || "Followed Rules 100%");
      setNoteTags(existing.tags || []);
    } else {
      setNoteContent("");
      setNoteMistakes("");
      setNoteWins("");
      setNoteRules("Followed Rules 100%");
      setNoteTags([]);
    }
    setNoteSavedFeedback(false);
    setShowNotesModal(true);
  };

  const handleSaveWeeklyNote = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeNoteWeek) return;
    setNoteSaving(true);
    try {
      if (storageMode === "local-browser") {
        const updatedNote: WeeklyNote = {
          week: activeNoteWeek,
          accountId: activeAccountId,
          content: noteContent,
          mistakes: noteMistakes,
          wins: noteWins,
          rulesAdherence: noteRules,
          tags: noteTags,
          updatedAt: new Date().toISOString(),
        };
        const allNotes = loadLocalNotesAll();
        allNotes[`${activeAccountId}:${activeNoteWeek}`] = updatedNote;
        if (activeAccountId === "acc_1") {
          allNotes[activeNoteWeek] = updatedNote;
        }
        saveLocalNotesAll(allNotes);
        setWeeklyNotes((prev) => ({
          ...prev,
          [activeNoteWeek]: updatedNote,
        }));
        setNoteSavedFeedback(true);
        setTimeout(() => setNoteSavedFeedback(false), 2500);
        return;
      }

      const res = await fetch("/api/notes", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          accountId: activeAccountId,
          week: activeNoteWeek,
          content: noteContent,
          mistakes: noteMistakes,
          wins: noteWins,
          rulesAdherence: noteRules,
          tags: noteTags,
        }),
      });
      if (res.ok) {
        const data = await res.json();
        setWeeklyNotes((prev) => ({
          ...prev,
          [activeNoteWeek]: data.note,
        }));
        setNoteSavedFeedback(true);
        setTimeout(() => setNoteSavedFeedback(false), 2500);
      }
    } catch (error) {
      console.error("Failed to save note", error);
    } finally {
      setNoteSaving(false);
    }
  };

  const toggleTag = (tag: string) => {
    if (noteTags.includes(tag)) {
      setNoteTags(noteTags.filter((t) => t !== tag));
    } else {
      setNoteTags([...noteTags, tag]);
    }
  };

  // Lot Size calculation
  const tpNum = parseFloat(calcTP);
  const slNum = parseFloat(calcSL);
  const diff = !isNaN(tpNum) && !isNaN(slNum) ? Math.abs(tpNum - slNum) : 0;
  const riskAmountNum = parseFloat(calcRiskAmount) || 0;
  const isLong = !isNaN(tpNum) && !isNaN(slNum) && tpNum > slNum;
  const isShort = !isNaN(tpNum) && !isNaN(slNum) && slNum > tpNum;
  const lotSizeResult = diff > 0 && riskAmountNum > 0 ? riskAmountNum / diff : null;

  const handleCopyLotSize = () => {
    if (lotSizeResult !== null) {
      navigator.clipboard.writeText(lotSizeResult.toFixed(2));
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    }
  };

  const handleApplyToTrade = () => {
    if (lotSizeResult !== null) {
      setLotSize(lotSizeResult.toFixed(2));
      setShowLotCalc(false);
      setShowModal(true);
    }
  };

  // Overall Statistics
  const totalPnL = trades.reduce((acc, trade) => acc + trade.pnl, 0);
  const winCount = trades.filter((t) => t.pnl > 0).length;
  const winRate = trades.length > 0 ? Math.round((winCount / trades.length) * 100) : 0;

  let validRRCount = 0;
  let totalRR = 0;
  trades.forEach((t) => {
    if (t.rr) {
      let ratio = NaN;
      if (t.rr.includes(":")) {
        const parts = t.rr.split(":");
        const risk = parseFloat(parts[0]);
        const reward = parseFloat(parts[1]);
        if (!isNaN(risk) && risk > 0 && !isNaN(reward)) {
          ratio = reward / risk;
        }
      } else {
        ratio = parseFloat(t.rr);
      }
      if (!isNaN(ratio)) {
        totalRR += ratio;
        validRRCount++;
      }
    }
  });
  const avgRR = validRRCount > 0 ? (totalRR / validRRCount).toFixed(2) : "N/A";

  // List of unique weeks sorted descending
  const availableWeeks = useMemo(() => {
    const set = new Set<string>();
    trades.forEach((t) => {
      if (t.week) set.add(t.week);
    });
    return Array.from(set).sort((a, b) => b.localeCompare(a));
  }, [trades]);

  // Set first week if none selected
  const currentSelectedWeek = selectedWeek || availableWeeks[0] || "";

  // Trades grouped by week
  const tradesByWeek = useMemo(() => {
    return trades.reduce((acc, trade) => {
      if (!acc[trade.week]) acc[trade.week] = [];
      acc[trade.week].push(trade);
      return acc;
    }, {} as Record<string, Trade[]>);
  }, [trades]);

  // Filtered trades for "All Trades" section
  const allFilteredTrades = useMemo(() => {
    return trades
      .filter((trade) => {
        if (searchTerm.trim()) {
          const q = searchTerm.toLowerCase();
          const matchPair = trade.pair.toLowerCase().includes(q);
          const matchNotes = trade.notes ? trade.notes.toLowerCase().includes(q) : false;
          const matchDate = trade.date.includes(q);
          const matchWeek = trade.week.toLowerCase().includes(q);
          if (!matchPair && !matchNotes && !matchDate && !matchWeek) return false;
        }
        if (outcomeFilter === "win" && trade.pnl <= 0) return false;
        if (outcomeFilter === "loss" && trade.pnl >= 0) return false;
        return true;
      })
      .sort((a, b) => {
        if (sortBy === "date-desc") return new Date(b.date).getTime() - new Date(a.date).getTime();
        if (sortBy === "date-asc") return new Date(a.date).getTime() - new Date(b.date).getTime();
        if (sortBy === "pnl-desc") return b.pnl - a.pnl;
        if (sortBy === "pnl-asc") return a.pnl - b.pnl;
        return 0;
      });
  }, [trades, searchTerm, outcomeFilter, sortBy]);

  // Active Week Trades & Stats
  const activeWeekTrades = currentSelectedWeek ? tradesByWeek[currentSelectedWeek] || [] : [];
  const activeWeekPnL = activeWeekTrades.reduce((acc, t) => acc + t.pnl, 0);
  const activeWeekWins = activeWeekTrades.filter((t) => t.pnl > 0).length;
  const activeWeekLosses = activeWeekTrades.filter((t) => t.pnl < 0).length;
  const activeWeekWinRate = activeWeekTrades.length > 0 ? Math.round((activeWeekWins / activeWeekTrades.length) * 100) : 0;
  const activeWeekBest = activeWeekTrades.length > 0 ? Math.max(...activeWeekTrades.map((t) => t.pnl)) : 0;
  const activeWeekWorst = activeWeekTrades.length > 0 ? Math.min(...activeWeekTrades.map((t) => t.pnl)) : 0;
  const activeWeekNote = currentSelectedWeek ? weeklyNotes[currentSelectedWeek] : null;

  const activeAccount = accounts.find((a) => a.id === activeAccountId) || null;

  // Trades for calendar based on filter ("all" accounts by default as user requested)
  const calendarTrades = useMemo(() => {
    const tradePool = allTrades.length > 0 ? allTrades : trades;
    if (calendarAccountFilter === "all") {
      return tradePool;
    }
    return tradePool.filter(
      (t) => (t.accountId || "acc_1") === calendarAccountFilter
    );
  }, [allTrades, trades, calendarAccountFilter]);

  // Trades grouped by date YYYY-MM-DD
  const tradesByDate = useMemo(() => {
    const map: Record<string, { trades: Trade[]; totalPnL: number; wins: number; losses: number; pairs: string[] }> = {};
    calendarTrades.forEach((trade) => {
      const d = trade.date;
      if (!map[d]) {
        map[d] = { trades: [], totalPnL: 0, wins: 0, losses: 0, pairs: [] };
      }
      map[d].trades.push(trade);
      map[d].totalPnL += trade.pnl;
      if (trade.pnl > 0) map[d].wins++;
      else if (trade.pnl < 0) map[d].losses++;
      if (trade.pair && !map[d].pairs.includes(trade.pair.toUpperCase())) {
        map[d].pairs.push(trade.pair.toUpperCase());
      }
    });
    return map;
  }, [calendarTrades]);

  // Calendar calculations for calendarMonth
  const calendarData = useMemo(() => {
    const year = calendarMonth.getFullYear();
    const month = calendarMonth.getMonth(); // 0-indexed

    const firstDayOfMonth = new Date(year, month, 1);
    const lastDayOfMonth = new Date(year, month + 1, 0);
    const daysInMonth = lastDayOfMonth.getDate();

    // Monday = 0, Sunday = 6
    let startDayOfWeek = firstDayOfMonth.getDay() - 1;
    if (startDayOfWeek === -1) startDayOfWeek = 6;

    const prevMonthLastDay = new Date(year, month, 0).getDate();
    const cells: {
      dateStr: string;
      dayNum: number;
      isCurrentMonth: boolean;
      isToday: boolean;
      data?: { trades: Trade[]; totalPnL: number; wins: number; losses: number; pairs: string[] };
    }[] = [];

    const now = new Date();
    const todayStr = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}-${String(now.getDate()).padStart(2, "0")}`;

    // Pad previous month days
    for (let i = startDayOfWeek - 1; i >= 0; i--) {
      const day = prevMonthLastDay - i;
      const prevDate = new Date(year, month - 1, day);
      const y = prevDate.getFullYear();
      const m = String(prevDate.getMonth() + 1).padStart(2, "0");
      const d = String(prevDate.getDate()).padStart(2, "0");
      const dateStr = `${y}-${m}-${d}`;
      cells.push({
        dateStr,
        dayNum: day,
        isCurrentMonth: false,
        isToday: dateStr === todayStr,
        data: tradesByDate[dateStr],
      });
    }

    // Current month days
    for (let day = 1; day <= daysInMonth; day++) {
      const y = year;
      const m = String(month + 1).padStart(2, "0");
      const d = String(day).padStart(2, "0");
      const dateStr = `${y}-${m}-${d}`;
      cells.push({
        dateStr,
        dayNum: day,
        isCurrentMonth: true,
        isToday: dateStr === todayStr,
        data: tradesByDate[dateStr],
      });
    }

    // Pad next month days
    const remainder = cells.length % 7;
    if (remainder !== 0) {
      const nextMonthDaysToAdd = 7 - remainder;
      for (let day = 1; day <= nextMonthDaysToAdd; day++) {
        const nextDate = new Date(year, month + 1, day);
        const y = nextDate.getFullYear();
        const m = String(nextDate.getMonth() + 1).padStart(2, "0");
        const d = String(nextDate.getDate()).padStart(2, "0");
        const dateStr = `${y}-${m}-${d}`;
        cells.push({
          dateStr,
          dayNum: day,
          isCurrentMonth: false,
          isToday: dateStr === todayStr,
          data: tradesByDate[dateStr],
        });
      }
    }

    // Month stats calculation
    let monthPnL = 0;
    let tradingDays = 0;
    let winDays = 0;
    let lossDays = 0;
    let bestDayPnL = -Infinity;
    let worstDayPnL = Infinity;

    cells.forEach((cell) => {
      if (cell.isCurrentMonth && cell.data && cell.data.trades.length > 0) {
        tradingDays++;
        monthPnL += cell.data.totalPnL;
        if (cell.data.totalPnL > 0) winDays++;
        else if (cell.data.totalPnL < 0) lossDays++;
        if (cell.data.totalPnL > bestDayPnL) bestDayPnL = cell.data.totalPnL;
        if (cell.data.totalPnL < worstDayPnL) worstDayPnL = cell.data.totalPnL;
      }
    });

    const monthWinRate = tradingDays > 0 ? Math.round((winDays / tradingDays) * 100) : 0;

    return {
      cells,
      monthPnL,
      tradingDays,
      winDays,
      lossDays,
      monthWinRate,
      bestDayPnL: bestDayPnL === -Infinity ? 0 : bestDayPnL,
      worstDayPnL: worstDayPnL === Infinity ? 0 : worstDayPnL,
    };
  }, [calendarMonth, tradesByDate]);

  return (
    <main>
      {/* Top Header with Universal Action Buttons & Account Switcher */}
      <div className="header" style={{ marginBottom: "1.5rem", border: "none", padding: 0 }}>
        <div>
          <h2 style={{ margin: 0 }}>Trading Command Center</h2>
          <p style={{ margin: "0.25rem 0 0 0", fontSize: "0.85rem" }}>
            Separate views for weekly deep-dives, interactive calendar, full trade history, and challenge metrics
          </p>
        </div>

        <div style={{ display: "flex", gap: "0.75rem", flexWrap: "wrap", alignItems: "center" }}>
          {/* Account Switcher Dropdown */}
          <div className="account-selector-wrapper">
            <button
              type="button"
              className="account-selector-pill"
              onClick={() => setShowAccountDropdown(!showAccountDropdown)}
            >
              <span style={{ fontSize: "1rem" }}>💼</span>
              <span style={{ fontWeight: 600, fontSize: "0.85rem" }}>
                {activeAccount ? activeAccount.name : "Account"}
              </span>
              <span className={`account-status-badge ${activeAccount?.status || "active"}`}>
                {activeAccount?.status === "breached"
                  ? "⚠️ Breached"
                  : activeAccount?.status === "passed"
                  ? "🏆 Passed"
                  : "🟢 Active"}
              </span>
              <span style={{ fontSize: "0.65rem", color: "var(--text-muted)" }}>▼</span>
            </button>

            {showAccountDropdown && (
              <>
                <div
                  style={{ position: "fixed", inset: 0, zIndex: 999 }}
                  onClick={() => setShowAccountDropdown(false)}
                />
                <div className="account-dropdown-menu">
                <div style={{ padding: "0.4rem 0.5rem", borderBottom: "1px solid var(--glass-border)", marginBottom: "0.4rem" }}>
                  <span style={{ fontSize: "0.75rem", textTransform: "uppercase", letterSpacing: "0.5px", color: "var(--text-muted)", fontWeight: 700 }}>
                    Trading Accounts ({accounts.length})
                  </span>
                </div>
                <div style={{ maxHeight: "240px", overflowY: "auto", display: "flex", flexDirection: "column", gap: "0.3rem" }}>
                  {accounts.map((acc) => (
                    <button
                      key={acc.id}
                      type="button"
                      className={`account-item-btn ${acc.id === activeAccountId ? "is-active" : ""}`}
                      onClick={() => handleSwitchAccount(acc.id)}
                    >
                      <div>
                        <div style={{ fontWeight: 600, fontSize: "0.85rem" }}>{acc.name}</div>
                        <div style={{ fontSize: "0.75rem", color: "var(--text-muted)" }}>
                          ${acc.initialBalance.toLocaleString()} Initial
                        </div>
                      </div>
                      <span className={`account-status-badge ${acc.status}`}>
                        {acc.status === "breached" ? "Breached" : acc.status === "passed" ? "Passed" : "Active"}
                      </span>
                    </button>
                  ))}
                </div>
                <div style={{ borderTop: "1px solid var(--glass-border)", paddingTop: "0.5rem", marginTop: "0.3rem" }}>
                  <button
                    type="button"
                    className="btn btn-outline"
                    style={{ width: "100%", padding: "0.5rem", fontSize: "0.8rem", justifyContent: "center" }}
                    onClick={() => {
                      setShowAccountDropdown(false);
                      setNewAccountName(`Account #${accounts.length + 1}`);
                      setNewAccountBalance(challenge?.initialBalance?.toString() || "5000");
                      setShowResetAccountModal(true);
                    }}
                  >
                    + Create New Account / Reset
                  </button>
                </div>
              </div>
              </>
            )}
          </div>

          <button
            className="btn btn-outline"
            style={{
              borderColor: "rgba(239, 68, 68, 0.4)",
              color: "#fca5a5",
              background: "rgba(239, 68, 68, 0.08)",
              fontWeight: 600,
              fontSize: "0.85rem",
              padding: "0.5rem 1rem",
            }}
            onClick={() => {
              setNewAccountName(`Account #${accounts.length + 1} (${challenge ? (challenge.initialBalance / 1000) : 5}K)`);
              setNewAccountBalance(challenge?.initialBalance?.toString() || "5000");
              setNewAccountDailyLoss(challenge?.maxDailyLossPercent?.toString() || "5");
              setNewAccountOverallLoss(challenge?.maxOverallLossPercent?.toString() || "10");
              setNewAccountProfitTarget(challenge?.profitTargetPercent?.toString() || "8");
              setShowResetAccountModal(true);
            }}
          >
            🔄 Reset / New Account
          </button>

          <button
            className="btn btn-outline"
            style={{
              borderColor: "var(--primary)",
              color: "#c7d2fe",
              background: "rgba(99, 102, 241, 0.12)",
              fontWeight: 600,
              fontSize: "0.85rem",
              padding: "0.5rem 1rem",
            }}
            onClick={() => setShowLotCalc(true)}
          >
            🧮 Lot Calculator
          </button>

          <button
            className="btn btn-primary"
            style={{ fontSize: "0.85rem", padding: "0.5rem 1.1rem" }}
            onClick={() => {
              setTradeError(null);
              setEditingTradeId(null);
              setPair("");
              setDate(new Date().toISOString().split("T")[0]);
              setPnl("");
              setRr("");
              setLotSize("");
              setNotes("");
              setScreenshot(null);
              setShowModal(true);
            }}
          >
            + Log Trade
          </button>
        </div>
      </div>

      {storageMode === "local-browser" && showStorageBanner && (
        <div
          style={{
            display: "flex",
            alignItems: "center",
            justifyContent: "space-between",
            gap: "1rem",
            padding: "0.65rem 1rem",
            marginBottom: "1rem",
            borderRadius: "8px",
            border: "1px solid rgba(245, 158, 11, 0.35)",
            background: "rgba(245, 158, 11, 0.1)",
            color: "#fde68a",
            fontSize: "0.82rem",
          }}
        >
          <span>
            Saving trades in this browser&apos;s local storage. Add <strong>Upstash Redis</strong> (and optionally <strong>Vercel Blob</strong> for screenshots) in Vercel for cloud sync across devices.
          </span>
          <button
            type="button"
            className="btn btn-outline"
            style={{ padding: "0.2rem 0.55rem", fontSize: "0.75rem" }}
            onClick={() => setShowStorageBanner(false)}
          >
            Dismiss
          </button>
        </div>
      )}

      {tradeWarning && (
        <div
          style={{
            display: "flex",
            alignItems: "center",
            justifyContent: "space-between",
            gap: "1rem",
            padding: "0.65rem 1rem",
            marginBottom: "1rem",
            borderRadius: "8px",
            border: "1px solid rgba(245, 158, 11, 0.35)",
            background: "rgba(245, 158, 11, 0.1)",
            color: "#fde68a",
            fontSize: "0.82rem",
          }}
        >
          <span>{tradeWarning}</span>
          <button
            type="button"
            className="btn btn-outline"
            style={{ padding: "0.2rem 0.55rem", fontSize: "0.75rem" }}
            onClick={() => setTradeWarning(null)}
          >
            Dismiss
          </button>
        </div>
      )}

      {/* Main Section Navigation Tabs */}
      <nav className="main-nav-tabs">
        <button
          type="button"
          className={`nav-tab ${activeSection === "weekly" ? "active" : ""}`}
          onClick={() => setActiveSection("weekly")}
        >
          <span>📅 Weekly Analysis</span>
          <span className="nav-tab-badge">{availableWeeks.length} Weeks</span>
        </button>

        <button
          type="button"
          className={`nav-tab ${activeSection === "calendar" ? "active" : ""}`}
          onClick={() => setActiveSection("calendar")}
        >
          <span>📆 Calendar View</span>
          <span className="nav-tab-badge">{calendarData.tradingDays} Trading Days</span>
        </button>

        <button
          type="button"
          className={`nav-tab ${activeSection === "all-trades" ? "active" : ""}`}
          onClick={() => setActiveSection("all-trades")}
        >
          <span>📋 All Trades Log</span>
          <span className="nav-tab-badge">{trades.length}</span>
        </button>

        <button
          type="button"
          className={`nav-tab ${activeSection === "challenge" ? "active" : ""}`}
          onClick={() => setActiveSection("challenge")}
        >
          <span>📊 Challenge & Stats</span>
          {activeAccount?.status === "breached" ? (
            <span className="nav-tab-badge" style={{ background: "rgba(239, 68, 68, 0.3)", color: "#f87171" }}>
              Breached
            </span>
          ) : challenge ? (
            <span className="nav-tab-badge">
              ${challenge.initialBalance.toLocaleString()}
            </span>
          ) : null}
        </button>
      </nav>

      {/* =================================================================== */}
      {/* SECTION 1: WEEKLY ANALYSIS (Organized Week-by-Week + Inline Notes)  */}
      {/* =================================================================== */}
      {activeSection === "weekly" && (
        <section>
          {availableWeeks.length === 0 ? (
            <div className="glass-panel" style={{ padding: "3rem", textAlign: "center" }}>
              <p>No trades logged yet to form weekly records.</p>
              <button className="btn btn-primary" onClick={() => setShowModal(true)}>
                + Log First Trade
              </button>
            </div>
          ) : (
            <div className="weekly-layout">
              {/* Left Sidebar: Week Picker & Weekly Analysis Card */}
              <aside className="weekly-sidebar">
                {/* Week Selector List */}
                <div className="week-selector-card">
                  <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "0.75rem" }}>
                    <h4 style={{ margin: 0, fontSize: "0.95rem" }}>Select Week</h4>
                    <span style={{ fontSize: "0.75rem", color: "var(--text-muted)" }}>
                      {availableWeeks.length} recorded
                    </span>
                  </div>

                  <div className="week-nav-list">
                    {availableWeeks.map((wk) => {
                      const wkTrades = tradesByWeek[wk] || [];
                      const wkPnL = wkTrades.reduce((acc, t) => acc + t.pnl, 0);
                      const hasNote = !!weeklyNotes[wk];
                      const isCurrent = wk === currentSelectedWeek;

                      return (
                        <button
                          key={wk}
                          type="button"
                          className={`week-list-item ${isCurrent ? "active" : ""}`}
                          onClick={() => setSelectedWeek(wk)}
                        >
                          <div>
                            <strong style={{ display: "block", fontSize: "0.85rem" }}>
                              Week {wk} {hasNote ? "📝" : ""}
                            </strong>
                            <span style={{ fontSize: "0.75rem", color: "var(--text-muted)" }}>
                              {wkTrades.length} trades
                            </span>
                          </div>
                          <span
                            style={{
                              fontSize: "0.85rem",
                              fontWeight: 700,
                              color: wkPnL >= 0 ? "#34d399" : "#f87171",
                            }}
                          >
                            {wkPnL >= 0 ? "+" : ""}${wkPnL.toFixed(2)}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* Analysis Notebook for Selected Week */}
                <div className="inline-analysis-card">
                  <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "0.75rem" }}>
                    <h4 style={{ margin: 0, color: "#c7d2fe", fontSize: "0.95rem" }}>
                      📝 Analysis: Week {currentSelectedWeek}
                    </h4>
                    <button
                      className="btn btn-outline btn-sm"
                      style={{ fontSize: "0.75rem", padding: "0.2rem 0.6rem" }}
                      onClick={() => openNotesModalForWeek(currentSelectedWeek)}
                    >
                      {activeWeekNote ? "✏️ Edit" : "+ Write"}
                    </button>
                  </div>

                  {activeWeekNote ? (
                    <div>
                      <div style={{ marginBottom: "0.65rem" }}>
                        <span
                          style={{
                            fontSize: "0.75rem",
                            padding: "2px 8px",
                            borderRadius: "4px",
                            background:
                              activeWeekNote.rulesAdherence === "Followed Rules 100%"
                                ? "rgba(16, 185, 129, 0.2)"
                                : "rgba(239, 68, 68, 0.2)",
                            color:
                              activeWeekNote.rulesAdherence === "Followed Rules 100%"
                                ? "#34d399"
                                : "#fca5a5",
                            fontWeight: 600,
                            display: "inline-block",
                          }}
                        >
                          {activeWeekNote.rulesAdherence}
                        </span>
                      </div>

                      {activeWeekNote.tags && activeWeekNote.tags.length > 0 && (
                        <div style={{ display: "flex", flexWrap: "wrap", gap: "0.3rem", marginBottom: "0.75rem" }}>
                          {activeWeekNote.tags.map((t) => (
                            <span key={t} className="analysis-tag">
                              {t}
                            </span>
                          ))}
                        </div>
                      )}

                      {activeWeekNote.content && (
                        <div
                          style={{
                            background: "rgba(0,0,0,0.3)",
                            padding: "0.75rem",
                            borderRadius: "8px",
                            fontSize: "0.85rem",
                            marginBottom: "0.75rem",
                            lineHeight: 1.45,
                            whiteSpace: "pre-wrap",
                          }}
                        >
                          {activeWeekNote.content}
                        </div>
                      )}

                      {activeWeekNote.wins && (
                        <div style={{ marginBottom: "0.5rem" }}>
                          <span style={{ fontSize: "0.75rem", color: "#34d399", fontWeight: 600 }}>
                            ✅ What Went Well:
                          </span>
                          <p style={{ margin: "0.2rem 0 0 0", fontSize: "0.8rem", color: "var(--text-main)", whiteSpace: "pre-wrap" }}>
                            {activeWeekNote.wins}
                          </p>
                        </div>
                      )}

                      {activeWeekNote.mistakes && (
                        <div style={{ marginBottom: "0.5rem" }}>
                          <span style={{ fontSize: "0.75rem", color: "#f87171", fontWeight: 600 }}>
                            ⚠️ Mistakes & Lessons:
                          </span>
                          <p style={{ margin: "0.2rem 0 0 0", fontSize: "0.8rem", color: "var(--text-main)", whiteSpace: "pre-wrap" }}>
                            {activeWeekNote.mistakes}
                          </p>
                        </div>
                      )}

                      <div style={{ fontSize: "0.7rem", color: "var(--text-muted)", marginTop: "0.75rem", textAlign: "right" }}>
                        Saved {new Date(activeWeekNote.updatedAt).toLocaleDateString()}
                      </div>
                    </div>
                  ) : (
                    <div style={{ textAlign: "center", padding: "1.5rem 0.5rem" }}>
                      <p style={{ fontSize: "0.85rem", marginBottom: "1rem" }}>
                        No analysis logged for Week {currentSelectedWeek} yet.
                      </p>
                      <button
                        className="btn btn-primary btn-sm"
                        onClick={() => openNotesModalForWeek(currentSelectedWeek)}
                      >
                        📝 Write Week Analysis
                      </button>
                    </div>
                  )}
                </div>
              </aside>

              {/* Right Content: Week Performance Banner & That Week's Trades */}
              <div style={{ display: "flex", flexDirection: "column", gap: "1.5rem" }}>
                {/* Week Performance Header */}
                <div className="week-banner" style={{ margin: 0 }}>
                  <div className="week-banner-header">
                    <div>
                      <h3 style={{ margin: 0, color: "#ffffff" }}>
                        Week {currentSelectedWeek} Trade Breakdown
                      </h3>
                      <p style={{ margin: "0.25rem 0 0 0", fontSize: "0.85rem" }}>
                        Reviewing {activeWeekTrades.length} trades executed in Week {currentSelectedWeek}
                      </p>
                    </div>
                    <button
                      className="btn btn-outline btn-sm"
                      onClick={() => openNotesModalForWeek(currentSelectedWeek)}
                    >
                      {activeWeekNote ? "✏️ Edit Analysis" : "📝 Add Analysis"}
                    </button>
                  </div>

                  <div className="week-banner-metrics" style={{ marginBottom: 0 }}>
                    <div className="metric-card">
                      <p>Week Net P&L</p>
                      <h4 className={activeWeekPnL >= 0 ? "text-success" : "text-danger"}>
                        {activeWeekPnL >= 0 ? "+" : ""}${activeWeekPnL.toFixed(2)}
                      </h4>
                    </div>
                    <div className="metric-card">
                      <p>Win Rate</p>
                      <h4>
                        {activeWeekWinRate}%{" "}
                        <span style={{ fontSize: "0.75rem", color: "var(--text-muted)", fontWeight: 400 }}>
                          ({activeWeekWins}W / {activeWeekLosses}L)
                        </span>
                      </h4>
                    </div>
                    <div className="metric-card">
                      <p>Total Trades</p>
                      <h4>{activeWeekTrades.length}</h4>
                    </div>
                    <div className="metric-card">
                      <p>Best Trade</p>
                      <h4 className="text-success">+${activeWeekBest.toFixed(2)}</h4>
                    </div>
                    <div className="metric-card">
                      <p>Worst Trade</p>
                      <h4 className="text-danger">${activeWeekWorst.toFixed(2)}</h4>
                    </div>
                  </div>
                </div>

                {/* Week's Trades Grid */}
                <div className="grid grid-cols-2">
                  {activeWeekTrades.map((trade) => {
                    const isWin = trade.pnl > 0;
                    return (
                      <div key={trade.id} className="glass-panel trade-card" style={{ padding: "1.25rem" }}>
                        <div className="trade-card-top">
                          <div style={{ display: "flex", alignItems: "center", gap: "0.5rem" }}>
                            <strong style={{ fontSize: "1.1rem" }}>{trade.pair}</strong>
                            {trade.lotSize && <span className="badge-lot">{trade.lotSize} Lots</span>}
                            <span className={`trade-outcome-badge ${isWin ? "win" : "loss"}`}>
                              {isWin ? "WIN" : "LOSS"}
                            </span>
                          </div>
                          <span
                            className={trade.pnl >= 0 ? "bg-success-light text-success" : "bg-danger-light text-danger"}
                            style={{ fontWeight: 700, fontSize: "0.95rem" }}
                          >
                            {trade.pnl >= 0 ? "+" : ""}${trade.pnl.toFixed(2)}
                          </span>
                        </div>

                        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", fontSize: "0.8rem", marginBottom: "0.75rem" }}>
                          <span style={{ color: "var(--text-muted)" }}>📅 {trade.date}</span>
                          {trade.rr && <span className="diff-badge" style={{ fontSize: "0.75rem" }}>R:R {trade.rr}</span>}
                        </div>

                        {trade.screenshot && (
                          <div
                            className="screenshot-thumb-wrap"
                            style={{ height: "160px" }}
                            onClick={() => setActiveLightboxTrade(trade)}
                            title="Click to view full chart screenshot"
                          >
                            <img src={getScreenshotUrl(trade.screenshot)} alt={`${trade.pair} Chart`} />
                            <div className="screenshot-zoom-overlay">
                              <span>🔍 Click to expand</span>
                            </div>
                          </div>
                        )}

                        {trade.notes && (
                          <div
                            style={{
                              background: "rgba(0,0,0,0.25)",
                              padding: "0.75rem",
                              borderRadius: "6px",
                              fontSize: "0.85rem",
                              marginBottom: "0.75rem",
                              borderLeft: "3px solid var(--primary)",
                              whiteSpace: "pre-wrap",
                            }}
                          >
                            {trade.notes}
                          </div>
                        )}

                        <div className="trade-card-actions">
                          <button
                            className="btn btn-outline btn-sm"
                            style={{ flex: 1 }}
                            onClick={() => openEditModal(trade)}
                          >
                            ✏️ Edit
                          </button>
                          <button
                            className="btn btn-danger-outline btn-sm"
                            style={{ flex: 1 }}
                            onClick={() => setTradeToDelete(trade)}
                          >
                            🗑️ Delete
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            </div>
          )}
        </section>
      )}

      {/* =================================================================== */}
      {/* SECTION 2: CALENDAR VIEW (Monthly Grid, Daily Realized PnL & Modal) */}
      {/* =================================================================== */}
      {activeSection === "calendar" && (
        <section className="calendar-wrapper">
          {/* Calendar Top Bar: Month switcher & Monthly Summary */}
          <div className="glass-panel" style={{ padding: "1.25rem 1.5rem" }}>
            <div className="calendar-topbar">
              <div className="calendar-nav-controls">
                <button
                  type="button"
                  className="calendar-nav-btn"
                  onClick={() =>
                    setCalendarMonth(new Date(calendarMonth.getFullYear(), calendarMonth.getMonth() - 1, 1))
                  }
                >
                  ◀ Prev
                </button>
                <h3 className="calendar-month-title">
                  {calendarMonth.toLocaleDateString("default", { month: "long", year: "numeric" })}
                </h3>
                <button
                  type="button"
                  className="calendar-nav-btn"
                  onClick={() =>
                    setCalendarMonth(new Date(calendarMonth.getFullYear(), calendarMonth.getMonth() + 1, 1))
                  }
                >
                  Next ▶
                </button>
                <button
                  type="button"
                  className="calendar-nav-btn"
                  style={{ marginLeft: "0.5rem" }}
                  onClick={() => setCalendarMonth(new Date())}
                >
                  Today
                </button>
              </div>

              {/* Scope filter for calendar */}
              <div style={{ display: "flex", alignItems: "center", gap: "0.4rem", flexWrap: "wrap" }}>
                <span style={{ fontSize: "0.75rem", color: "var(--text-muted)", fontWeight: 600, textTransform: "uppercase", letterSpacing: "0.5px" }}>
                  Accounts:
                </span>
                <button
                  type="button"
                  className={`view-toggle-btn ${calendarAccountFilter === "all" ? "active" : ""}`}
                  style={{ fontSize: "0.78rem", fontWeight: 600 }}
                  onClick={() => setCalendarAccountFilter("all")}
                >
                  🌐 All Accounts ({allTrades.length > 0 ? allTrades.length : trades.length})
                </button>
                {accounts.map((acc) => (
                  <button
                    key={acc.id}
                    type="button"
                    className={`view-toggle-btn ${calendarAccountFilter === acc.id ? "active" : ""}`}
                    style={{ fontSize: "0.78rem" }}
                    onClick={() => setCalendarAccountFilter(acc.id)}
                  >
                    {acc.name}
                  </button>
                ))}
              </div>

              {/* Monthly Stats Summary */}
              <div className="calendar-month-stats">
                <div className="calendar-stat-pill">
                  <span>Month Realized PnL</span>
                  <strong className={calendarData.monthPnL >= 0 ? "text-success" : "text-danger"}>
                    {calendarData.monthPnL >= 0 ? "+" : ""}${calendarData.monthPnL.toFixed(2)}
                  </strong>
                </div>
                <div style={{ width: "1px", height: "24px", background: "var(--glass-border)" }} />
                <div className="calendar-stat-pill">
                  <span>Trading Days</span>
                  <strong style={{ color: "var(--text-main)" }}>{calendarData.tradingDays} Days</strong>
                </div>
                <div style={{ width: "1px", height: "24px", background: "var(--glass-border)" }} />
                <div className="calendar-stat-pill">
                  <span>Win Rate</span>
                  <strong style={{ color: calendarData.monthWinRate >= 50 ? "#34d399" : "#f87171" }}>
                    {calendarData.monthWinRate}% ({calendarData.winDays}W - {calendarData.lossDays}L)
                  </strong>
                </div>
                <div style={{ width: "1px", height: "24px", background: "var(--glass-border)" }} />
                <div className="calendar-stat-pill">
                  <span>Best / Worst</span>
                  <span style={{ fontSize: "0.85rem", fontWeight: 600 }}>
                    <span className="text-success">+${calendarData.bestDayPnL.toFixed(2)}</span>
                    {" / "}
                    <span className="text-danger">-${Math.abs(calendarData.worstDayPnL).toFixed(2)}</span>
                  </span>
                </div>
              </div>
            </div>
          </div>

          {/* Calendar Grid */}
          <div className="glass-panel" style={{ padding: "1.25rem", overflowX: "auto" }}>
            <table className="calendar-grid-table">
              <thead>
                <tr>
                  <th className="calendar-weekday-header">Mon</th>
                  <th className="calendar-weekday-header">Tue</th>
                  <th className="calendar-weekday-header">Wed</th>
                  <th className="calendar-weekday-header">Thu</th>
                  <th className="calendar-weekday-header">Fri</th>
                  <th className="calendar-weekday-header" style={{ color: "rgba(148, 163, 184, 0.5)" }}>Sat</th>
                  <th className="calendar-weekday-header" style={{ color: "rgba(148, 163, 184, 0.5)" }}>Sun</th>
                </tr>
              </thead>
              <tbody>
                {Array.from({ length: Math.ceil(calendarData.cells.length / 7) }).map((_, rowIndex) => {
                  const rowCells = calendarData.cells.slice(rowIndex * 7, (rowIndex + 1) * 7);
                  return (
                    <tr key={rowIndex}>
                      {rowCells.map((cell) => {
                        const hasTrades = Boolean(cell.data && cell.data.trades.length > 0);
                        const isProfit = hasTrades && cell.data!.totalPnL > 0;
                        const isLoss = hasTrades && cell.data!.totalPnL < 0;
                        const isSelected = selectedCalendarDate === cell.dateStr;

                        return (
                          <td
                            key={cell.dateStr}
                            className={`calendar-cell ${!cell.isCurrentMonth ? "other-month" : ""} ${
                              cell.isToday ? "is-today" : ""
                            } ${isProfit ? "has-profit" : ""} ${isLoss ? "has-loss" : ""} ${
                              isSelected ? "is-selected" : ""
                            }`}
                            onClick={() => {
                              setSelectedCalendarDate(cell.dateStr);
                              setShowDayDetailsModal(true);
                            }}
                          >
                            <div className="cell-header">
                              <span className="cell-day-num">{cell.dayNum}</span>
                              {hasTrades && (
                                <span className="cell-trade-count">
                                  {cell.data!.trades.length} {cell.data!.trades.length === 1 ? "trade" : "trades"}
                                </span>
                              )}
                            </div>

                            {hasTrades ? (
                              <>
                                <span
                                  className={`cell-pnl-badge ${
                                    isProfit ? "cell-pnl-positive" : isLoss ? "cell-pnl-negative" : "cell-pnl-even"
                                  }`}
                                >
                                  {cell.data!.totalPnL >= 0 ? "+" : ""}${cell.data!.totalPnL.toFixed(2)}
                                </span>
                                {cell.data!.pairs && cell.data!.pairs.length > 0 && (
                                  <div className="cell-pairs-list">
                                    {cell.data!.pairs.slice(0, 2).map((p) => (
                                      <span key={p} className="cell-pair-pill">
                                        {p}
                                      </span>
                                    ))}
                                    {cell.data!.pairs.length > 2 && (
                                      <span className="cell-pair-pill">+{cell.data!.pairs.length - 2}</span>
                                    )}
                                  </div>
                                )}
                              </>
                            ) : (
                              <div style={{ height: "24px" }} />
                            )}
                          </td>
                        );
                      })}
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </section>
      )}

      {/* =================================================================== */}
      {/* SECTION 3: ALL TRADES LOG (Full Management, Search, Filters, Table) */}
      {/* =================================================================== */}
      {activeSection === "all-trades" && (
        <section>
          {/* Controls Bar */}
          <div className="controls-bar">
            {/* Search */}
            <div className="search-input-wrap">
              <span className="search-icon">🔍</span>
              <input
                type="text"
                className="form-control"
                placeholder="Search by pair, week (e.g. W38), or notes..."
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
              />
            </div>

            {/* Outcome Filter */}
            <div className="filter-btn-group">
              <button
                type="button"
                className={`filter-btn ${outcomeFilter === "all" ? "active" : ""}`}
                onClick={() => setOutcomeFilter("all")}
              >
                All ({trades.length})
              </button>
              <button
                type="button"
                className={`filter-btn ${outcomeFilter === "win" ? "active" : ""}`}
                onClick={() => setOutcomeFilter("win")}
              >
                Wins 🟢
              </button>
              <button
                type="button"
                className={`filter-btn ${outcomeFilter === "loss" ? "active" : ""}`}
                onClick={() => setOutcomeFilter("loss")}
              >
                Losses 🔴
              </button>
            </div>

            {/* Sort Dropdown */}
            <select
              className="form-control"
              style={{ width: "auto", minWidth: "160px" }}
              value={sortBy}
              onChange={(e) => setSortBy(e.target.value as any)}
            >
              <option value="date-desc">Date: Newest</option>
              <option value="date-asc">Date: Oldest</option>
              <option value="pnl-desc">P&L: Highest</option>
              <option value="pnl-asc">P&L: Lowest</option>
            </select>

            {/* View Mode Toggle: Cards vs Table */}
            <div style={{ display: "flex", gap: "0.25rem", background: "rgba(0,0,0,0.3)", padding: "3px", borderRadius: "8px" }}>
              <button
                type="button"
                className={`view-toggle-btn ${allTradesViewMode === "cards" ? "active" : ""}`}
                onClick={() => setAllTradesViewMode("cards")}
                title="Card View"
              >
                🗂️ Cards
              </button>
              <button
                type="button"
                className={`view-toggle-btn ${allTradesViewMode === "table" ? "active" : ""}`}
                onClick={() => setAllTradesViewMode("table")}
                title="Table View"
              >
                📊 Table
              </button>
            </div>
          </div>

          {/* Results Summary */}
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "1rem" }}>
            <span style={{ fontSize: "0.9rem", color: "var(--text-muted)" }}>
              Showing <strong>{allFilteredTrades.length}</strong> of {trades.length} trades
            </span>
            {(searchTerm || outcomeFilter !== "all") && (
              <button
                className="btn btn-outline btn-sm"
                onClick={() => {
                  setSearchTerm("");
                  setOutcomeFilter("all");
                }}
              >
                Reset Filters
              </button>
            )}
          </div>

          {/* Display Trades according to View Mode */}
          {allFilteredTrades.length === 0 ? (
            <div className="glass-panel" style={{ padding: "3rem", textAlign: "center" }}>
              <p>No trades match your search criteria.</p>
              <button
                className="btn btn-outline"
                onClick={() => {
                  setSearchTerm("");
                  setOutcomeFilter("all");
                }}
              >
                Clear Search
              </button>
            </div>
          ) : allTradesViewMode === "table" ? (
            /* COMPACT HIGH-EFFICIENCY TABLE VIEW */
            <div className="trades-table-container">
              <table className="trades-table">
                <thead>
                  <tr>
                    <th>Date</th>
                    <th>Week</th>
                    <th>Pair</th>
                    <th>Chart</th>
                    <th>Lot Size</th>
                    <th>Outcome</th>
                    <th>P&L ($)</th>
                    <th>R:R</th>
                    <th>Setup Notes</th>
                    <th>Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {allFilteredTrades.map((t) => {
                    const isWin = t.pnl > 0;
                    return (
                      <tr key={t.id}>
                        <td>{t.date}</td>
                        <td>
                          <button
                            type="button"
                            onClick={() => {
                              setSelectedWeek(t.week);
                              setActiveSection("weekly");
                            }}
                            style={{
                              background: "none",
                              border: "none",
                              color: "var(--primary)",
                              cursor: "pointer",
                              textDecoration: "underline",
                              fontSize: "inherit",
                            }}
                          >
                            {t.week}
                          </button>
                        </td>
                        <td><strong>{t.pair}</strong></td>
                        <td>
                          {t.screenshot ? (
                            <img
                              src={getScreenshotUrl(t.screenshot)}
                              alt={t.pair}
                              className="table-thumb"
                              onClick={() => setActiveLightboxTrade(t)}
                              title="Click to zoom chart"
                            />
                          ) : (
                            <span style={{ color: "var(--text-muted)", fontSize: "0.75rem" }}>None</span>
                          )}
                        </td>
                        <td>{t.lotSize ? `${t.lotSize} Lots` : "—"}</td>
                        <td>
                          <span className={`trade-outcome-badge ${isWin ? "win" : "loss"}`}>
                            {isWin ? "WIN" : "LOSS"}
                          </span>
                        </td>
                        <td>
                          <span className={t.pnl >= 0 ? "text-success" : "text-danger"} style={{ fontWeight: 700 }}>
                            {t.pnl >= 0 ? "+" : ""}${t.pnl.toFixed(2)}
                          </span>
                        </td>
                        <td>{t.rr || "—"}</td>
                        <td style={{ maxWidth: "250px", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
                          {t.notes || <span style={{ color: "var(--text-muted)", fontStyle: "italic" }}>No notes</span>}
                        </td>
                        <td>
                          <div style={{ display: "flex", gap: "0.35rem" }}>
                            <button className="btn btn-outline btn-sm" style={{ padding: "0.2rem 0.5rem" }} onClick={() => openEditModal(t)}>
                              ✏️
                            </button>
                            <button className="btn btn-danger-outline btn-sm" style={{ padding: "0.2rem 0.5rem" }} onClick={() => setTradeToDelete(t)}>
                              🗑️
                            </button>
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          ) : (
            /* CARDS GRID VIEW */
            <div className="grid grid-cols-2">
              {allFilteredTrades.map((trade) => {
                const isWin = trade.pnl > 0;
                return (
                  <div key={trade.id} className="glass-panel trade-card" style={{ padding: "1.5rem" }}>
                    <div className="trade-card-top">
                      <div style={{ display: "flex", alignItems: "center", gap: "0.5rem" }}>
                        <strong style={{ fontSize: "1.15rem" }}>{trade.pair}</strong>
                        {trade.lotSize && <span className="badge-lot">{trade.lotSize} Lots</span>}
                        <span className={`trade-outcome-badge ${isWin ? "win" : "loss"}`}>
                          {isWin ? "WIN" : "LOSS"}
                        </span>
                      </div>
                      <span className={trade.pnl >= 0 ? "bg-success-light text-success" : "bg-danger-light text-danger"} style={{ fontWeight: 700, fontSize: "1rem" }}>
                        {trade.pnl >= 0 ? "+" : ""}${trade.pnl.toFixed(2)}
                      </span>
                    </div>

                    <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", fontSize: "0.85rem", marginBottom: "1rem" }}>
                      <span style={{ color: "var(--text-muted)" }}>
                        📅 {trade.date} &nbsp;•&nbsp;
                        <button
                          type="button"
                          onClick={() => {
                            setSelectedWeek(trade.week);
                            setActiveSection("weekly");
                          }}
                          style={{ background: "none", border: "none", color: "var(--primary)", cursor: "pointer", textDecoration: "underline", fontSize: "inherit", padding: 0 }}
                        >
                          Week {trade.week}
                        </button>
                      </span>
                      {trade.rr && <span className="diff-badge" style={{ fontSize: "0.75rem" }}>R:R {trade.rr}</span>}
                    </div>

                    {trade.screenshot && (
                      <div
                        className="screenshot-thumb-wrap"
                        onClick={() => setActiveLightboxTrade(trade)}
                        title="Click to view full chart screenshot"
                      >
                        <img src={getScreenshotUrl(trade.screenshot)} alt={`${trade.pair} Chart`} />
                        <div className="screenshot-zoom-overlay">
                          <span>🔍 Click to expand chart</span>
                        </div>
                      </div>
                    )}

                    {trade.notes ? (
                      <div
                        style={{
                          background: "rgba(0,0,0,0.3)",
                          padding: "0.85rem 1rem",
                          borderRadius: "8px",
                          fontSize: "0.85rem",
                          lineHeight: 1.45,
                          marginBottom: "1rem",
                          borderLeft: "3px solid var(--primary)",
                          whiteSpace: "pre-wrap",
                        }}
                      >
                        {trade.notes}
                      </div>
                    ) : (
                      <div style={{ fontSize: "0.8rem", color: "var(--text-muted)", fontStyle: "italic", marginBottom: "1rem" }}>
                        No notes logged for this trade.
                      </div>
                    )}

                    <div className="trade-card-actions">
                      <button className="btn btn-outline btn-sm" style={{ flex: 1 }} onClick={() => openEditModal(trade)}>
                        ✏️ Edit Trade
                      </button>
                      <button className="btn btn-danger-outline btn-sm" style={{ flex: 1 }} onClick={() => setTradeToDelete(trade)}>
                        🗑️ Delete Trade
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </section>
      )}

      {/* =================================================================== */}
      {/* SECTION 3: CHALLENGE & STATS (Prop Firm Progress & Overview)        */}
      {/* =================================================================== */}
      {activeSection === "challenge" && (
        <section>
          {/* Challenge Glass Panel */}
          {challenge && (
            <div
              className="glass-panel"
              style={{
                padding: "2rem",
                marginBottom: "2rem",
                border: "1px solid rgba(99, 102, 241, 0.4)",
              }}
            >
              <div
                style={{
                  display: "flex",
                  justifyContent: "space-between",
                  alignItems: "center",
                  marginBottom: "1.5rem",
                  flexWrap: "wrap",
                  gap: "1rem",
                }}
              >
                <div>
                  <h3 style={{ margin: 0, color: "var(--primary)" }}>Prop Firm Challenge Tracker</h3>
                  <p style={{ fontSize: "0.9rem" }}>Initial Balance: ${challenge.initialBalance.toLocaleString()}</p>
                </div>
                <div style={{ display: "flex", gap: "0.5rem", flexWrap: "wrap" }}>
                  <button
                    className="btn btn-outline"
                    style={{ padding: "0.4rem 1rem", fontSize: "0.8rem", borderColor: "var(--primary)", color: "#c7d2fe" }}
                    onClick={() => setShowLotCalc(true)}
                  >
                    🧮 Lot Calculator
                  </button>
                  <button
                    className="btn btn-outline"
                    style={{ padding: "0.4rem 1rem", fontSize: "0.8rem" }}
                    onClick={() => setShowRulesModal(true)}
                  >
                    📜 Rules
                  </button>
                  <button
                    className="btn btn-outline"
                    style={{ padding: "0.4rem 1rem", fontSize: "0.8rem" }}
                    onClick={() => setShowChallengeSettings(true)}
                  >
                    ⚙️ Settings
                  </button>
                </div>
              </div>

              {(() => {
                const todayStr = new Date().toISOString().split("T")[0];
                const todayPnL = trades.filter((t) => t.date === todayStr).reduce((acc, t) => acc + t.pnl, 0);

                const maxDailyLoss = challenge.initialBalance * (challenge.maxDailyLossPercent / 100);
                const maxOverallLoss = challenge.initialBalance * (challenge.maxOverallLossPercent / 100);
                const profitTarget = challenge.initialBalance * (challenge.profitTargetPercent / 100);

                const isDailyBreached = todayPnL <= -maxDailyLoss;
                const isOverallBreached = totalPnL <= -maxOverallLoss;
                const isBreached = isDailyBreached || isOverallBreached;
                const isPassed = totalPnL >= profitTarget;

                return (
                  <>
                    {(isBreached || activeAccount?.status === "breached") && (
                      <div
                        style={{
                          background: "linear-gradient(135deg, rgba(239, 68, 68, 0.25), rgba(15, 23, 42, 0.8))",
                          border: "1px solid var(--danger)",
                          padding: "1.75rem",
                          borderRadius: "14px",
                          marginBottom: "2rem",
                          textAlign: "center",
                          boxShadow: "0 8px 30px rgba(239, 68, 68, 0.2)",
                        }}
                      >
                        <h2 style={{ color: "var(--danger)", margin: 0, fontSize: "1.75rem" }}>⚠️ ACCOUNT BREACHED</h2>
                        <p style={{ color: "var(--text-main)", marginTop: "0.6rem", fontSize: "0.95rem" }}>
                          {isDailyBreached
                            ? `You have exceeded your Max Daily Loss limit of $${maxDailyLoss.toFixed(2)}.`
                            : isOverallBreached
                            ? `You have exceeded your Max Overall Loss limit of $${maxOverallLoss.toFixed(2)}.`
                            : `This account (${activeAccount?.name || "Account"}) is marked as breached.`}
                        </p>

                        <div style={{ marginTop: "1.25rem", display: "flex", flexDirection: "column", alignItems: "center", gap: "0.6rem" }}>
                          <button
                            type="button"
                            className="btn btn-primary"
                            style={{
                              background: "linear-gradient(135deg, #ef4444, #dc2626)",
                              borderColor: "#ef4444",
                              fontWeight: 700,
                              fontSize: "1rem",
                              padding: "0.75rem 2rem",
                              boxShadow: "0 4px 16px rgba(239, 68, 68, 0.4)",
                            }}
                            onClick={() => {
                              setNewAccountName(`Account #${accounts.length + 1} (${challenge ? (challenge.initialBalance / 1000) : 5}K)`);
                              setNewAccountBalance(challenge?.initialBalance?.toString() || "5000");
                              setNewAccountDailyLoss(challenge?.maxDailyLossPercent?.toString() || "5");
                              setNewAccountOverallLoss(challenge?.maxOverallLossPercent?.toString() || "10");
                              setNewAccountProfitTarget(challenge?.profitTargetPercent?.toString() || "8");
                              setShowResetAccountModal(true);
                            }}
                          >
                            🔄 Reset & Start New Account
                          </button>
                          <span style={{ fontSize: "0.85rem", color: "#cbd5e1" }}>
                            🛡️ <strong>Zero Data Loss:</strong> All your previous trades, notes, and metrics will be safely archived and accessible anytime via the account switcher.
                          </span>
                        </div>
                      </div>
                    )}
                    {isPassed && !isBreached && (
                      <div
                        style={{
                          background: "rgba(16, 185, 129, 0.2)",
                          border: "1px solid var(--success)",
                          padding: "1rem",
                          borderRadius: "8px",
                          marginBottom: "2rem",
                          textAlign: "center",
                        }}
                      >
                        <h2 style={{ color: "var(--success)", margin: 0 }}>🎉 CHALLENGE PASSED!</h2>
                        <p style={{ color: "var(--text-main)", marginTop: "0.5rem" }}>
                          You have reached your Profit Target of ${profitTarget.toFixed(2)}. Congratulations!
                        </p>
                      </div>
                    )}

                    <div className="grid grid-cols-3" style={{ marginBottom: "1rem", gap: "2rem" }}>
                      <div>
                        <p style={{ fontSize: "0.9rem", marginBottom: "0.5rem" }}>Current Balance</p>
                        <h2
                          style={{
                            fontSize: "2rem",
                            color: isBreached ? "var(--danger)" : isPassed ? "var(--success)" : "inherit",
                          }}
                        >
                          $
                          {(challenge.initialBalance + totalPnL).toLocaleString(undefined, {
                            minimumFractionDigits: 2,
                            maximumFractionDigits: 2,
                          })}
                        </h2>
                      </div>

                      {/* Daily Loss Tracker */}
                      <div>
                        <div
                          style={{
                            display: "flex",
                            justifyContent: "space-between",
                            fontSize: "0.9rem",
                            marginBottom: "0.5rem",
                          }}
                        >
                          <span>Today's PnL</span>
                          <span className={todayPnL >= 0 ? "text-success" : "text-danger"}>
                            {todayPnL >= 0 ? "+" : ""}${todayPnL.toFixed(2)} / -${maxDailyLoss.toFixed(2)} Limit
                          </span>
                        </div>
                        <div
                          style={{
                            width: "100%",
                            height: "8px",
                            background: "rgba(255,255,255,0.1)",
                            borderRadius: "4px",
                            overflow: "hidden",
                          }}
                        >
                          <div
                            style={{
                              width: `${Math.min((Math.abs(Math.min(todayPnL, 0)) / maxDailyLoss) * 100, 100)}%`,
                              height: "100%",
                              background: isDailyBreached
                                ? "var(--danger)"
                                : Math.abs(Math.min(todayPnL, 0)) / maxDailyLoss > 0.8
                                ? "var(--danger)"
                                : "#fbbf24",
                              transition: "width 0.3s ease",
                            }}
                          />
                        </div>
                      </div>

                      {/* Overall Progress */}
                      <div>
                        <div
                          style={{
                            display: "flex",
                            justifyContent: "space-between",
                            fontSize: "0.9rem",
                            marginBottom: "0.5rem",
                          }}
                        >
                          <span>{totalPnL >= 0 ? "Profit Target" : "Overall Loss Limit"}</span>
                          <span className={totalPnL >= 0 ? "text-success" : "text-danger"}>
                            ${Math.abs(totalPnL).toFixed(2)} / $
                            {totalPnL >= 0 ? profitTarget.toFixed(2) : maxOverallLoss.toFixed(2)}
                          </span>
                        </div>
                        <div
                          style={{
                            width: "100%",
                            height: "8px",
                            background: "rgba(255,255,255,0.1)",
                            borderRadius: "4px",
                            overflow: "hidden",
                          }}
                        >
                          <div
                            style={{
                              width: `${
                                totalPnL >= 0
                                  ? Math.min((totalPnL / profitTarget) * 100, 100)
                                  : Math.min((Math.abs(totalPnL) / maxOverallLoss) * 100, 100)
                              }%`,
                              height: "100%",
                              background:
                                totalPnL >= 0
                                  ? "var(--success)"
                                  : isOverallBreached || Math.abs(totalPnL) / maxOverallLoss > 0.8
                                  ? "var(--danger)"
                                  : "#fbbf24",
                              transition: "width 0.3s ease",
                            }}
                          />
                        </div>
                      </div>
                    </div>
                  </>
                );
              })()}
            </div>
          )}

          {/* Overall Performance Stat Cards */}
          <div className="grid" style={{ gridTemplateColumns: "repeat(auto-fit, minmax(200px, 1fr))" }}>
            <div className="glass-panel" style={{ padding: "1.5rem" }}>
              <p>Total Net P&L</p>
              <h2 className={totalPnL >= 0 ? "text-success" : "text-danger"}>${totalPnL.toFixed(2)}</h2>
            </div>
            <div className="glass-panel" style={{ padding: "1.5rem" }}>
              <p>Win Rate</p>
              <h2>{winRate}%</h2>
            </div>
            <div className="glass-panel" style={{ padding: "1.5rem" }}>
              <p>Average R:R</p>
              <h2>{avgRR !== "N/A" ? `1 : ${avgRR}` : "N/A"}</h2>
            </div>
            <div className="glass-panel" style={{ padding: "1.5rem" }}>
              <p>Total Trades Logged</p>
              <h2>{trades.length}</h2>
            </div>
          </div>
        </section>
      )}

      {/* =================================================================== */}
      {/* MODALS                                                              */}
      {/* =================================================================== */}

      {/* FULLSCREEN IMAGE LIGHTBOX MODAL */}
      {activeLightboxTrade && (
        <div className="lightbox-overlay" onClick={() => setActiveLightboxTrade(null)}>
          <div className="lightbox-header" onClick={(e) => e.stopPropagation()}>
            <div style={{ display: "flex", alignItems: "center", gap: "1rem", flexWrap: "wrap" }}>
              <h3 style={{ margin: 0 }}>{activeLightboxTrade.pair} Chart Analysis</h3>
              <span className={`trade-outcome-badge ${activeLightboxTrade.pnl >= 0 ? "win" : "loss"}`}>
                {activeLightboxTrade.pnl >= 0 ? "+" : ""}${activeLightboxTrade.pnl.toFixed(2)}
              </span>
              <span style={{ fontSize: "0.85rem", color: "var(--text-muted)" }}>
                {activeLightboxTrade.date} &nbsp;|&nbsp; Week {activeLightboxTrade.week}
                {activeLightboxTrade.lotSize ? ` | ${activeLightboxTrade.lotSize} Lots` : ""}
                {activeLightboxTrade.rr ? ` | R:R ${activeLightboxTrade.rr}` : ""}
              </span>
            </div>
            <button
              className="btn btn-outline btn-sm"
              onClick={() => setActiveLightboxTrade(null)}
              style={{ fontSize: "1.2rem", padding: "0.2rem 0.6rem" }}
            >
              ✕
            </button>
          </div>

          <div className="lightbox-body" onClick={() => setActiveLightboxTrade(null)}>
            <img
              src={getScreenshotUrl(activeLightboxTrade.screenshot)}
              alt={`${activeLightboxTrade.pair} full size`}
              onClick={(e) => e.stopPropagation()}
            />
          </div>

          {activeLightboxTrade.notes && (
            <div
              style={{
                background: "rgba(0,0,0,0.6)",
                padding: "0.75rem 1rem",
                borderRadius: "8px",
                maxWidth: "800px",
                margin: "0.5rem auto 0 auto",
                fontSize: "0.85rem",
                color: "#e2e8f0",
                textAlign: "center",
              }}
              onClick={(e) => e.stopPropagation()}
            >
              <strong>Notes:</strong> {activeLightboxTrade.notes}
            </div>
          )}
        </div>
      )}

      {/* DELETE TRADE CONFIRMATION MODAL */}
      {tradeToDelete && (
        <div className="modal-overlay" onClick={() => setTradeToDelete(null)}>
          <div className="modal-content" onClick={(e) => e.stopPropagation()}>
            <div style={{ textAlign: "center", marginBottom: "1.5rem" }}>
              <span style={{ fontSize: "3rem" }}>⚠️</span>
              <h3 style={{ color: "var(--danger)", marginTop: "0.5rem" }}>Delete Trade?</h3>
              <p style={{ marginTop: "0.5rem" }}>
                Are you sure you want to delete this trade record for{" "}
                <strong style={{ color: "var(--text-main)" }}>{tradeToDelete.pair}</strong> (
                {tradeToDelete.pnl >= 0 ? "+" : ""}${tradeToDelete.pnl.toFixed(2)}) on {tradeToDelete.date}?
              </p>
              <p style={{ fontSize: "0.8rem", color: "var(--text-muted)" }}>
                This action cannot be undone and will update your challenge balance.
              </p>
            </div>

            <div style={{ display: "flex", gap: "1rem", justifyContent: "center" }}>
              <button type="button" className="btn btn-outline" onClick={() => setTradeToDelete(null)}>
                Cancel
              </button>
              <button
                type="button"
                className="btn"
                style={{ background: "var(--danger)", color: "white" }}
                onClick={handleDeleteTrade}
              >
                Yes, Delete Trade
              </button>
            </div>
          </div>
        </div>
      )}

      {/* WEEKLY ANALYSIS & JOURNAL NOTES MODAL */}
      {showNotesModal && (
        <div className="modal-overlay" onClick={() => setShowNotesModal(false)}>
          <div className="modal-content modal-lg" onClick={(e) => e.stopPropagation()}>
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", marginBottom: "1.5rem" }}>
              <div>
                <h3 style={{ margin: 0, color: "var(--primary)", display: "flex", alignItems: "center", gap: "0.5rem" }}>
                  <span>📝</span> Weekly Analysis & Trading Journal
                </h3>
                <p style={{ margin: "0.25rem 0 0 0", fontSize: "0.85rem", color: "var(--text-muted)" }}>
                  Write reflections, lessons learned, and mistake logs for easy review anytime
                </p>
              </div>
              <button
                type="button"
                onClick={() => setShowNotesModal(false)}
                style={{ background: "transparent", border: "none", color: "var(--text-muted)", fontSize: "1.5rem", cursor: "pointer" }}
              >
                ✕
              </button>
            </div>

            <form onSubmit={handleSaveWeeklyNote}>
              {/* Select Target Week */}
              <div className="form-group">
                <label>Select Week for this Analysis:</label>
                <select
                  className="form-control"
                  value={activeNoteWeek}
                  onChange={(e) => {
                    const newWk = e.target.value;
                    setActiveNoteWeek(newWk);
                    const existing = weeklyNotes[newWk];
                    if (existing) {
                      setNoteContent(existing.content || "");
                      setNoteMistakes(existing.mistakes || "");
                      setNoteWins(existing.wins || "");
                      setNoteRules(existing.rulesAdherence || "Followed Rules 100%");
                      setNoteTags(existing.tags || []);
                    } else {
                      setNoteContent("");
                      setNoteMistakes("");
                      setNoteWins("");
                      setNoteRules("Followed Rules 100%");
                      setNoteTags([]);
                    }
                  }}
                >
                  {availableWeeks.map((wk) => (
                    <option key={wk} value={wk}>
                      Week {wk} {weeklyNotes[wk] ? "✓ (Has saved notes)" : ""}
                    </option>
                  ))}
                  {!availableWeeks.includes(getWeekNumber(new Date())) && (
                    <option value={getWeekNumber(new Date())}>Current ({getWeekNumber(new Date())})</option>
                  )}
                </select>
              </div>

              {/* Rule Adherence Selector */}
              <div className="form-group">
                <label>Trading Discipline / Rule Adherence:</label>
                <select
                  className="form-control"
                  value={noteRules}
                  onChange={(e) => setNoteRules(e.target.value)}
                >
                  <option value="Followed Rules 100%">🟢 Followed Rules 100% (Strict Execution)</option>
                  <option value="Minor Deviations">🟡 Minor Deviations (Early Exit / SL Tweaked)</option>
                  <option value="Breached Rules / Overtraded">🔴 Breached Rules / Overtraded / FOMO</option>
                </select>
              </div>

              {/* Quick Tag Chips */}
              <div className="form-group">
                <label>Key Tags & Psychological Observations:</label>
                <div className="tag-selector-group">
                  {SUGGESTED_TAGS.map((tag) => {
                    const isSelected = noteTags.includes(tag);
                    return (
                      <button
                        key={tag}
                        type="button"
                        className={`tag-chip ${isSelected ? "active" : ""}`}
                        onClick={() => toggleTag(tag)}
                      >
                        {isSelected ? "✓ " : "+ "}
                        {tag}
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Main Analysis Textarea */}
              <div className="form-group">
                <label>General Weekly Market Analysis & Performance Summary:</label>
                <textarea
                  className="form-control note-textarea"
                  rows={4}
                  placeholder="Summarize the week: market conditions, trending vs choppy, overall execution quality..."
                  value={noteContent}
                  onChange={(e) => setNoteContent(e.target.value)}
                />
              </div>

              {/* Wins & What Worked */}
              <div className="form-group">
                <label>✅ What Went Well (Wins, Patience, Good Habits):</label>
                <textarea
                  className="form-control"
                  rows={2}
                  placeholder="e.g. Waited patiently for 15M pinbars, let winners hit TP without touching SL..."
                  value={noteWins}
                  onChange={(e) => setNoteWins(e.target.value)}
                />
              </div>

              {/* Mistakes & Lessons Learned */}
              <div className="form-group">
                <label>⚠️ Mistakes, Slippage & Lessons for Next Week:</label>
                <textarea
                  className="form-control"
                  rows={2}
                  placeholder="e.g. Entered before candle close, SL was placed too tight inside consolidation..."
                  value={noteMistakes}
                  onChange={(e) => setNoteMistakes(e.target.value)}
                />
              </div>

              {/* Action Buttons */}
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginTop: "2rem" }}>
                <div>
                  {noteSavedFeedback && (
                    <span style={{ color: "var(--success)", fontWeight: 600, fontSize: "0.9rem" }}>
                      ✅ Analysis saved successfully!
                    </span>
                  )}
                </div>

                <div style={{ display: "flex", gap: "1rem" }}>
                  <button type="button" className="btn btn-outline" onClick={() => setShowNotesModal(false)}>
                    Close
                  </button>
                  <button type="submit" className="btn btn-primary" disabled={noteSaving}>
                    {noteSaving ? "Saving..." : "💾 Save Analysis"}
                  </button>
                </div>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* LOG / EDIT TRADE MODAL */}
      {showModal && (
        <div
          className="modal-overlay"
          onClick={(e) => {
            if (e.target === e.currentTarget) setShowModal(false);
          }}
        >
          <div className="modal-content">
            <h3 style={{ marginBottom: "1.5rem" }}>{editingTradeId ? "Edit Trade" : "Log New Trade"}</h3>
            <form onSubmit={handleSubmit}>
              <div className="form-group">
                <label>Asset / Pair</label>
                <input
                  type="text"
                  className="form-control"
                  placeholder="e.g. XAUUSD or EURUSD"
                  value={pair}
                  onChange={(e) => setPair(e.target.value)}
                  required
                />
              </div>
              <div className="form-group">
                <label>Date</label>
                <input
                  type="date"
                  className="form-control"
                  value={date}
                  onChange={(e) => setDate(e.target.value)}
                  required
                />
              </div>
              <div className="form-group">
                <label>Profit/Loss ($)</label>
                <input
                  type="number"
                  step="0.01"
                  className="form-control"
                  placeholder="-50.00 or 150.00"
                  value={pnl}
                  onChange={(e) => setPnl(e.target.value)}
                  required
                />
              </div>
              <div className="form-group">
                <label>Risk/Reward Ratio</label>
                <input
                  type="text"
                  className="form-control"
                  placeholder="e.g. 1:2 or 2.5"
                  value={rr}
                  onChange={(e) => setRr(e.target.value)}
                />
              </div>
              <div className="form-group">
                <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "0.5rem" }}>
                  <label style={{ margin: 0 }}>Lot Size (Optional)</label>
                  <button
                    type="button"
                    className="btn btn-outline"
                    style={{ padding: "0.2rem 0.6rem", fontSize: "0.75rem", borderColor: "var(--primary)", color: "#c7d2fe" }}
                    onClick={() => setShowLotCalc(true)}
                  >
                    🧮 Calc Lot Size
                  </button>
                </div>
                <input
                  type="text"
                  className="form-control"
                  placeholder="e.g. 2.50"
                  value={lotSize}
                  onChange={(e) => setLotSize(e.target.value)}
                />
              </div>
              <div className="form-group">
                <label>Screenshot {editingTradeId && "(Optional: leave empty to keep current)"}</label>
                <input
                  type="file"
                  className="form-control"
                  accept="image/*"
                  onChange={(e) => {
                    if (e.target.files && e.target.files[0]) {
                      setScreenshot(e.target.files[0]);
                    }
                  }}
                />
              </div>
              <div className="form-group">
                <label>Trade Notes & Setup Strategy</label>
                <textarea
                  className="form-control"
                  rows={3}
                  placeholder="What was your setup? Why did you enter? Rejection level? Liquidity sweep?"
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                />
              </div>
              {tradeError && (
                <div
                  style={{
                    marginTop: "1rem",
                    padding: "0.7rem 0.9rem",
                    borderRadius: "8px",
                    border: "1px solid rgba(239, 68, 68, 0.45)",
                    background: "rgba(239, 68, 68, 0.12)",
                    color: "#fecaca",
                    fontSize: "0.85rem",
                  }}
                >
                  {tradeError}
                </div>
              )}
              <div style={{ display: "flex", gap: "1rem", justifyContent: "flex-end", marginTop: "2rem" }}>
                <button type="button" className="btn btn-outline" onClick={() => setShowModal(false)}>
                  Cancel
                </button>
                <button type="submit" className="btn btn-primary" disabled={isSavingTrade}>
                  {isSavingTrade ? "Saving..." : editingTradeId ? "Update Trade" : "Save Trade"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* CHALLENGE SETTINGS MODAL */}
      {showChallengeSettings && challenge && (
        <div
          className="modal-overlay"
          onClick={(e) => {
            if (e.target === e.currentTarget) setShowChallengeSettings(false);
          }}
        >
          <div className="modal-content">
            <h3 style={{ marginBottom: "1.5rem" }}>Challenge Settings</h3>
            <form
              onSubmit={async (e) => {
                e.preventDefault();
                if (storageMode === "local-browser") {
                  saveLocalChallenge(challenge);
                  const localAccs = loadLocalAccounts();
                  setAccounts(localAccs.accounts);
                  setShowChallengeSettings(false);
                  return;
                }
                try {
                  const res = await fetch("/api/challenge", {
                    method: "POST",
                    headers: { "Content-Type": "application/json" },
                    body: JSON.stringify(challenge),
                  });
                  if (res.ok) setShowChallengeSettings(false);
                } catch (err) {
                  console.error(err);
                }
              }}
            >
              <div className="form-group">
                <label>Initial Balance ($)</label>
                <input
                  type="number"
                  className="form-control"
                  value={challenge.initialBalance}
                  onChange={(e) => setChallenge({ ...challenge, initialBalance: parseFloat(e.target.value) })}
                  required
                />
              </div>
              <div className="form-group">
                <label>Profit Target (%)</label>
                <input
                  type="number"
                  className="form-control"
                  value={challenge.profitTargetPercent}
                  onChange={(e) => setChallenge({ ...challenge, profitTargetPercent: parseFloat(e.target.value) })}
                  required
                />
              </div>
              <div className="form-group">
                <label>Max Daily Loss (%)</label>
                <input
                  type="number"
                  className="form-control"
                  value={challenge.maxDailyLossPercent}
                  onChange={(e) => setChallenge({ ...challenge, maxDailyLossPercent: parseFloat(e.target.value) })}
                  required
                />
              </div>
              <div className="form-group">
                <label>Max Overall Loss (%)</label>
                <input
                  type="number"
                  className="form-control"
                  value={challenge.maxOverallLossPercent}
                  onChange={(e) => setChallenge({ ...challenge, maxOverallLossPercent: parseFloat(e.target.value) })}
                  required
                />
              </div>
              <div style={{ display: "flex", gap: "1rem", justifyContent: "flex-end", marginTop: "2rem" }}>
                <button type="button" className="btn btn-outline" onClick={() => setShowChallengeSettings(false)}>
                  Cancel
                </button>
                <button type="submit" className="btn btn-primary">
                  Save Settings
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* RULES MODAL */}
      {showRulesModal && challenge && (
        <div
          className="modal-overlay"
          onClick={(e) => {
            if (e.target === e.currentTarget) setShowRulesModal(false);
          }}
        >
          <div className="modal-content">
            <h3 style={{ marginBottom: "1.5rem", color: "var(--primary)" }}>📜 Prop Firm Challenge Rules</h3>
            <div style={{ marginBottom: "1rem", padding: "1rem", background: "rgba(0,0,0,0.2)", borderRadius: "8px" }}>
              <p style={{ marginBottom: "0.5rem" }}>
                <strong style={{ color: "var(--text-main)" }}>Initial Account Balance:</strong> $
                {challenge.initialBalance.toLocaleString()}
              </p>
            </div>

            <div
              style={{
                marginBottom: "1rem",
                padding: "1rem",
                background: "rgba(16, 185, 129, 0.1)",
                borderLeft: "4px solid var(--success)",
                borderRadius: "4px",
              }}
            >
              <h4 style={{ color: "var(--success)" }}>Profit Target: {challenge.profitTargetPercent}%</h4>
              <p>
                You must reach a total profit of{" "}
                <strong>
                  $
                  {((challenge.initialBalance * challenge.profitTargetPercent) / 100).toLocaleString(undefined, {
                    minimumFractionDigits: 2,
                  })}
                </strong>{" "}
                (Target Balance: $
                {(
                  challenge.initialBalance +
                  (challenge.initialBalance * challenge.profitTargetPercent) / 100
                ).toLocaleString()}
                ) to pass the challenge.
              </p>
            </div>

            <div
              style={{
                marginBottom: "1rem",
                padding: "1rem",
                background: "rgba(239, 68, 68, 0.1)",
                borderLeft: "4px solid var(--danger)",
                borderRadius: "4px",
              }}
            >
              <h4 style={{ color: "var(--danger)" }}>Max Daily Loss: {challenge.maxDailyLossPercent}%</h4>
              <p>
                Your equity must not drop by more than{" "}
                <strong>
                  $
                  {((challenge.initialBalance * challenge.maxDailyLossPercent) / 100).toLocaleString(undefined, {
                    minimumFractionDigits: 2,
                  })}
                </strong>{" "}
                on any single trading day. If breached, you lose the account.
              </p>
            </div>

            <div
              style={{
                marginBottom: "1rem",
                padding: "1rem",
                background: "rgba(239, 68, 68, 0.1)",
                borderLeft: "4px solid var(--danger)",
                borderRadius: "4px",
              }}
            >
              <h4 style={{ color: "var(--danger)" }}>Max Overall Loss: {challenge.maxOverallLossPercent}%</h4>
              <p>
                Your overall balance must not fall below{" "}
                <strong>
                  $
                  {(
                    challenge.initialBalance -
                    (challenge.initialBalance * challenge.maxOverallLossPercent) / 100
                  ).toLocaleString(undefined, { minimumFractionDigits: 2 })}
                </strong>{" "}
                at any point. If breached, you lose the account.
              </p>
            </div>

            <div style={{ display: "flex", justifyContent: "flex-end", marginTop: "2rem" }}>
              <button className="btn btn-primary" onClick={() => setShowRulesModal(false)}>
                Understood
              </button>
            </div>
          </div>
        </div>
      )}

      {/* LOT SIZE CALCULATOR MODAL */}
      {showLotCalc && (
        <div
          className="modal-overlay"
          onClick={(e) => {
            if (e.target === e.currentTarget) setShowLotCalc(false);
          }}
        >
          <div className="modal-content modal-lg">
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", marginBottom: "1.5rem" }}>
              <div>
                <h3 style={{ margin: 0, color: "var(--primary)", display: "flex", alignItems: "center", gap: "0.5rem" }}>
                  <span>🧮</span> Lot Size Calculator
                </h3>
                <p style={{ margin: "0.25rem 0 0 0", fontSize: "0.85rem", color: "var(--text-muted)" }}>
                  (Account Balance × Risk) ÷ |TP - SL|
                </p>
              </div>
              <button
                type="button"
                onClick={() => setShowLotCalc(false)}
                style={{ background: "transparent", border: "none", color: "var(--text-muted)", fontSize: "1.5rem", cursor: "pointer" }}
              >
                ✕
              </button>
            </div>

            {/* Account Balance */}
            <div className="form-group">
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "0.5rem" }}>
                <label style={{ margin: 0 }}>Account Balance ($)</label>
                {challenge && (
                  <button
                    type="button"
                    onClick={() => {
                      const bal = challenge.initialBalance.toString();
                      setCalcAccount(bal);
                      const pct = parseFloat(calcRiskPercent) || 0;
                      setCalcRiskAmount(((challenge.initialBalance * pct) / 100).toFixed(2));
                    }}
                    style={{ background: "transparent", border: "none", color: "var(--primary)", fontSize: "0.75rem", cursor: "pointer", textDecoration: "underline" }}
                  >
                    Reset to Initial (${challenge.initialBalance.toLocaleString()})
                  </button>
                )}
              </div>
              <input
                type="number"
                className="form-control"
                value={calcAccount}
                onChange={(e) => {
                  const val = e.target.value;
                  setCalcAccount(val);
                  const numAccount = parseFloat(val) || 0;
                  const numPercent = parseFloat(calcRiskPercent) || 0;
                  setCalcRiskAmount(((numAccount * numPercent) / 100).toFixed(2));
                }}
                placeholder="e.g. 5000"
              />
            </div>

            {/* Risk Inputs */}
            <div className="grid grid-cols-2" style={{ gap: "1rem", marginBottom: "1.25rem" }}>
              <div className="form-group" style={{ marginBottom: 0 }}>
                <label>Risk Percentage (%)</label>
                <input
                  type="number"
                  step="0.1"
                  className="form-control"
                  value={calcRiskPercent}
                  onChange={(e) => {
                    const val = e.target.value;
                    setCalcRiskPercent(val);
                    const numAccount = parseFloat(calcAccount) || 0;
                    const numPercent = parseFloat(val) || 0;
                    setCalcRiskAmount(((numAccount * numPercent) / 100).toFixed(2));
                  }}
                  placeholder="e.g. 1"
                />
                <div className="chip-group">
                  {[0.5, 1, 1.5, 2, 3].map((p) => (
                    <button
                      key={p}
                      type="button"
                      className={`chip-btn ${parseFloat(calcRiskPercent) === p ? "active" : ""}`}
                      onClick={() => {
                        setCalcRiskPercent(p.toString());
                        const numAccount = parseFloat(calcAccount) || 0;
                        setCalcRiskAmount(((numAccount * p) / 100).toFixed(2));
                      }}
                    >
                      {p}%
                    </button>
                  ))}
                </div>
              </div>

              <div className="form-group" style={{ marginBottom: 0 }}>
                <label>Risk Amount ($)</label>
                <input
                  type="number"
                  step="0.01"
                  className="form-control"
                  value={calcRiskAmount}
                  onChange={(e) => {
                    const val = e.target.value;
                    setCalcRiskAmount(val);
                    const numAccount = parseFloat(calcAccount) || 0;
                    const numAmount = parseFloat(val) || 0;
                    if (numAccount > 0) {
                      setCalcRiskPercent(((numAmount / numAccount) * 100).toFixed(2));
                    }
                  }}
                  placeholder="e.g. 50"
                />
                <p style={{ fontSize: "0.75rem", marginTop: "0.5rem", color: "var(--text-muted)" }}>
                  Total dollars at risk
                </p>
              </div>
            </div>

            {/* TP and SL Inputs */}
            <div className="grid grid-cols-2" style={{ gap: "1rem", marginTop: "1rem" }}>
              <div className="form-group" style={{ marginBottom: 0 }}>
                <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "0.5rem" }}>
                  <label style={{ margin: 0 }}>Take Profit (TP)</label>
                  {isLong && <span className="diff-badge" style={{ color: "var(--success)" }}>Long Target</span>}
                  {isShort && <span className="diff-badge" style={{ color: "var(--danger)" }}>Short Target</span>}
                </div>
                <input
                  type="number"
                  step="any"
                  className="form-control"
                  value={calcTP}
                  onChange={(e) => setCalcTP(e.target.value)}
                  placeholder="e.g. 400"
                />
              </div>

              <div className="form-group" style={{ marginBottom: 0 }}>
                <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "0.5rem" }}>
                  <label style={{ margin: 0 }}>Stop Loss (SL)</label>
                  <span className={`diff-badge ${diff === 0 ? "danger" : ""}`}>
                    Diff: {diff.toFixed(2)} pts
                  </span>
                </div>
                <input
                  type="number"
                  step="any"
                  className="form-control"
                  value={calcSL}
                  onChange={(e) => setCalcSL(e.target.value)}
                  placeholder="e.g. 380"
                />
              </div>
            </div>

            {/* Result Box */}
            <div className="calc-result-box">
              <div style={{ fontSize: "0.8rem", color: "var(--text-muted)", textTransform: "uppercase", letterSpacing: "0.5px" }}>
                Recommended Position Size
              </div>
              <div className="calc-lot-value">
                {lotSizeResult !== null ? lotSizeResult.toFixed(2) : "0.00"}
                <span style={{ fontSize: "1.25rem", fontWeight: 500, color: "var(--text-muted)", marginLeft: "0.5rem" }}>Lots</span>
              </div>

              {diff === 0 ? (
                <div style={{ color: "var(--danger)", fontSize: "0.85rem", marginTop: "0.5rem" }}>
                  ⚠️ TP and SL cannot be equal (difference is 0)
                </div>
              ) : (
                <div className="formula-breakdown">
                  Formula: (${parseFloat(calcAccount || "0").toLocaleString()} × {calcRiskPercent}% = $
                  {parseFloat(calcRiskAmount || "0").toFixed(2)}) ÷ {diff.toFixed(2)} ={" "}
                  <strong>{lotSizeResult !== null ? lotSizeResult.toFixed(2) : "0.00"} Lots</strong>
                </div>
              )}
            </div>

            {/* Action Buttons */}
            <div style={{ display: "flex", gap: "1rem", justifyContent: "flex-end", marginTop: "1.5rem", flexWrap: "wrap" }}>
              <button
                type="button"
                className="btn btn-outline"
                onClick={handleCopyLotSize}
                disabled={lotSizeResult === null}
              >
                {copied ? "✅ Copied!" : "📋 Copy Lot Size"}
              </button>
              <button
                type="button"
                className="btn btn-primary"
                onClick={handleApplyToTrade}
                disabled={lotSizeResult === null}
              >
                Apply to Trade Form →
              </button>
            </div>
          </div>
        </div>
      )}

      {/* DAY TRADES DRILLDOWN MODAL */}
      {showDayDetailsModal && selectedCalendarDate && (
        <div
          className="modal-overlay"
          onClick={(e) => {
            if (e.target === e.currentTarget) setShowDayDetailsModal(false);
          }}
        >
          <div className="modal-content" style={{ maxWidth: "800px", maxHeight: "88vh", overflowY: "auto" }}>
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", marginBottom: "1.25rem" }}>
              <div>
                <span style={{ fontSize: "0.8rem", textTransform: "uppercase", letterSpacing: "1px", color: "var(--primary)", fontWeight: 700 }}>
                  Day Performance Breakdown
                </span>
                <h3 style={{ margin: "0.25rem 0 0 0" }}>
                  {new Date(selectedCalendarDate + "T00:00:00").toLocaleDateString(undefined, {
                    weekday: "long",
                    month: "long",
                    day: "numeric",
                    year: "numeric",
                  })}
                </h3>
              </div>
              <button
                type="button"
                className="btn btn-outline"
                style={{ padding: "0.3rem 0.7rem", fontSize: "0.9rem" }}
                onClick={() => setShowDayDetailsModal(false)}
              >
                ✕ Close
              </button>
            </div>

            {(() => {
              const dayData = tradesByDate[selectedCalendarDate];
              const dayTrades = dayData ? dayData.trades : [];
              const dayPnL = dayData ? dayData.totalPnL : 0;
              const dayWins = dayData ? dayData.wins : 0;
              const dayLosses = dayData ? dayData.losses : 0;

              return (
                <>
                  {/* Summary row */}
                  <div className="day-modal-summary-card">
                    <div>
                      <span style={{ fontSize: "0.75rem", color: "var(--text-muted)" }}>Realized PnL</span>
                      <h3 className={dayPnL >= 0 ? "text-success" : "text-danger"} style={{ margin: "0.2rem 0 0 0" }}>
                        {dayPnL >= 0 ? "+" : ""}${dayPnL.toFixed(2)}
                      </h3>
                    </div>
                    <div>
                      <span style={{ fontSize: "0.75rem", color: "var(--text-muted)" }}>Trades Count</span>
                      <h3 style={{ margin: "0.2rem 0 0 0" }}>{dayTrades.length}</h3>
                    </div>
                    <div>
                      <span style={{ fontSize: "0.75rem", color: "var(--text-muted)" }}>Win / Loss</span>
                      <h3 style={{ margin: "0.2rem 0 0 0", color: "#34d399" }}>
                        {dayWins}W <span style={{ color: "var(--text-muted)" }}>/</span> <span style={{ color: "#f87171" }}>{dayLosses}L</span>
                      </h3>
                    </div>
                  </div>

                  {/* Trades List */}
                  {dayTrades.length === 0 ? (
                    <div style={{ textAlign: "center", padding: "2.5rem", background: "rgba(255,255,255,0.02)", borderRadius: "10px", marginBottom: "1.5rem" }}>
                      <p style={{ margin: 0, color: "var(--text-muted)" }}>No trades recorded on this date.</p>
                      <button
                        type="button"
                        className="btn btn-primary"
                        style={{ marginTop: "1rem" }}
                        onClick={() => {
                          setShowDayDetailsModal(false);
                          setEditingTradeId(null);
                          setPair("");
                          setDate(selectedCalendarDate);
                          setPnl("");
                          setRr("");
                          setLotSize("");
                          setNotes("");
                          setScreenshot(null);
                          setShowModal(true);
                        }}
                      >
                        + Log Trade for this Day
                      </button>
                    </div>
                  ) : (
                    <div>
                      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "1rem" }}>
                        <h4 style={{ margin: 0 }}>Trades on this Day ({dayTrades.length})</h4>
                        <button
                          type="button"
                          className="btn btn-outline"
                          style={{ padding: "0.35rem 0.75rem", fontSize: "0.8rem", borderColor: "var(--primary)", color: "#c7d2fe" }}
                          onClick={() => {
                            setShowDayDetailsModal(false);
                            setEditingTradeId(null);
                            setPair("");
                            setDate(selectedCalendarDate);
                            setPnl("");
                            setRr("");
                            setLotSize("");
                            setNotes("");
                            setScreenshot(null);
                            setShowModal(true);
                          }}
                        >
                          + Add Another Trade
                        </button>
                      </div>

                      <div style={{ display: "flex", flexDirection: "column", gap: "0.85rem" }}>
                        {dayTrades.map((t) => (
                          <div
                            key={t.id}
                            style={{
                              background: "rgba(255, 255, 255, 0.03)",
                              border: `1px solid ${t.pnl >= 0 ? "rgba(16, 185, 129, 0.3)" : "rgba(239, 68, 68, 0.3)"}`,
                              borderRadius: "10px",
                              padding: "1rem",
                              display: "flex",
                              gap: "1rem",
                              alignItems: "center",
                              justifyContent: "space-between",
                              flexWrap: "wrap",
                            }}
                          >
                            <div style={{ display: "flex", alignItems: "center", gap: "1rem" }}>
                              {t.screenshot ? (
                                <img
                                  src={getScreenshotUrl(t.screenshot)}
                                  alt={`${t.pair} screenshot`}
                                  style={{
                                    width: "64px",
                                    height: "48px",
                                    objectFit: "cover",
                                    borderRadius: "6px",
                                    cursor: "pointer",
                                    border: "1px solid var(--glass-border)",
                                  }}
                                  onClick={() => setActiveLightboxTrade(t)}
                                />
                              ) : (
                                <div
                                  style={{
                                    width: "64px",
                                    height: "48px",
                                    background: "rgba(255,255,255,0.05)",
                                    borderRadius: "6px",
                                    display: "flex",
                                    alignItems: "center",
                                    justifyContent: "center",
                                    fontSize: "0.8rem",
                                    color: "var(--text-muted)",
                                  }}
                                >
                                  No img
                                </div>
                              )}

                              <div>
                                <div style={{ display: "flex", alignItems: "center", gap: "0.5rem" }}>
                                  <strong style={{ fontSize: "1.1rem" }}>{t.pair}</strong>
                                  <span
                                    style={{
                                      fontSize: "0.95rem",
                                      fontWeight: 700,
                                      color: t.pnl >= 0 ? "var(--success)" : "var(--danger)",
                                    }}
                                  >
                                    {t.pnl >= 0 ? "+" : ""}${t.pnl.toFixed(2)}
                                  </span>

                                  {(() => {
                                    const tradeAcc = accounts.find((a) => a.id === (t.accountId || "acc_1"));
                                    return (
                                      <span
                                        style={{
                                          fontSize: "0.7rem",
                                          background: "rgba(99, 102, 241, 0.15)",
                                          color: "#c7d2fe",
                                          border: "1px solid rgba(99, 102, 241, 0.3)",
                                          padding: "0.1rem 0.45rem",
                                          borderRadius: "4px",
                                          fontWeight: 600,
                                        }}
                                      >
                                        💼 {tradeAcc ? tradeAcc.name : "Account"}
                                      </span>
                                    );
                                  })()}
                                </div>
                                <div style={{ fontSize: "0.8rem", color: "var(--text-muted)", marginTop: "0.2rem" }}>
                                  {t.lotSize && <span>Lots: {t.lotSize} • </span>}
                                  {t.rr && <span>R:R: {t.rr} • </span>}
                                  <span>Week: {t.week}</span>
                                </div>
                                {t.notes && (
                                  <p style={{ margin: "0.3rem 0 0 0", fontSize: "0.85rem", color: "#cbd5e1" }}>
                                    📝 {t.notes}
                                  </p>
                                )}
                              </div>
                            </div>

                            <div style={{ display: "flex", gap: "0.5rem" }}>
                              <button
                                type="button"
                                className="btn btn-outline"
                                style={{ padding: "0.35rem 0.7rem", fontSize: "0.8rem" }}
                                onClick={() => {
                                  setShowDayDetailsModal(false);
                                  openEditModal(t);
                                }}
                              >
                                ✏️ Edit
                              </button>
                              <button
                                type="button"
                                className="btn btn-outline"
                                style={{ padding: "0.35rem 0.7rem", fontSize: "0.8rem", borderColor: "rgba(239, 68, 68, 0.4)", color: "#f87171" }}
                                onClick={() => {
                                  setShowDayDetailsModal(false);
                                  setTradeToDelete(t);
                                }}
                              >
                                🗑️ Delete
                              </button>
                            </div>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}
                </>
              );
            })()}
          </div>
        </div>
      )}

      {/* RESET ACCOUNT / CREATE NEW ACCOUNT MODAL */}
      {showResetAccountModal && (
        <div
          className="modal-overlay"
          onClick={(e) => {
            if (e.target === e.currentTarget) setShowResetAccountModal(false);
          }}
        >
          <div className="modal-content" style={{ maxWidth: "550px" }}>
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "1.25rem" }}>
              <div>
                <span style={{ fontSize: "0.8rem", textTransform: "uppercase", letterSpacing: "1px", color: "var(--primary)", fontWeight: 700 }}>
                  Account Reset & Setup
                </span>
                <h3 style={{ margin: "0.2rem 0 0 0" }}>Start New Trading Account</h3>
              </div>
              <button
                type="button"
                className="btn btn-outline"
                style={{ padding: "0.3rem 0.6rem", fontSize: "0.85rem" }}
                onClick={() => setShowResetAccountModal(false)}
              >
                ✕
              </button>
            </div>

            {/* Safe data preservation callout */}
            <div className="safe-reset-callout">
              <span style={{ fontSize: "1.2rem" }}>🛡️</span>
              <div>
                <strong>Safe Account Reset: Zero Data Loss</strong>
                <p style={{ margin: "0.2rem 0 0 0", fontSize: "0.8rem", color: "#e0e7ff" }}>
                  All trades, screenshots, and weekly reviews from your previous account will remain permanently saved. You can switch between accounts anytime from the top bar!
                </p>
              </div>
            </div>

            <form onSubmit={handleCreateAccount}>
              <div className="form-group">
                <label>New Account Name</label>
                <input
                  type="text"
                  className="form-control"
                  placeholder={`e.g. Account #${accounts.length + 1} (${parseFloat(newAccountBalance) >= 1000 ? parseFloat(newAccountBalance)/1000 + "K Challenge" : "$" + newAccountBalance})`}
                  value={newAccountName}
                  onChange={(e) => setNewAccountName(e.target.value)}
                />
              </div>

              {/* Initial Balance with Presets */}
              <div className="form-group">
                <label>Starting Balance ($)</label>
                <div style={{ display: "flex", gap: "0.4rem", flexWrap: "wrap", marginBottom: "0.5rem" }}>
                  {[5000, 10000, 25000, 50000, 100000].map((preset) => (
                    <button
                      key={preset}
                      type="button"
                      className={`view-toggle-btn ${newAccountBalance === preset.toString() ? "active" : ""}`}
                      onClick={() => setNewAccountBalance(preset.toString())}
                    >
                      ${preset >= 1000 ? `${preset / 1000}K` : preset}
                    </button>
                  ))}
                </div>
                <input
                  type="number"
                  step="any"
                  className="form-control"
                  value={newAccountBalance}
                  onChange={(e) => setNewAccountBalance(e.target.value)}
                  required
                />
              </div>

              <div className="grid grid-cols-3" style={{ gap: "0.75rem", marginBottom: "1rem" }}>
                <div className="form-group" style={{ marginBottom: 0 }}>
                  <label style={{ fontSize: "0.8rem" }}>Profit Target (%)</label>
                  <input
                    type="number"
                    step="any"
                    className="form-control"
                    value={newAccountProfitTarget}
                    onChange={(e) => setNewAccountProfitTarget(e.target.value)}
                    required
                  />
                </div>
                <div className="form-group" style={{ marginBottom: 0 }}>
                  <label style={{ fontSize: "0.8rem" }}>Max Daily Loss (%)</label>
                  <input
                    type="number"
                    step="any"
                    className="form-control"
                    value={newAccountDailyLoss}
                    onChange={(e) => setNewAccountDailyLoss(e.target.value)}
                    required
                  />
                </div>
                <div className="form-group" style={{ marginBottom: 0 }}>
                  <label style={{ fontSize: "0.8rem" }}>Max Overall (%)</label>
                  <input
                    type="number"
                    step="any"
                    className="form-control"
                    value={newAccountOverallLoss}
                    onChange={(e) => setNewAccountOverallLoss(e.target.value)}
                    required
                  />
                </div>
              </div>

              <div style={{ marginBottom: "1.5rem" }}>
                <label style={{ display: "flex", alignItems: "center", gap: "0.5rem", cursor: "pointer", fontSize: "0.85rem", color: "#cbd5e1" }}>
                  <input
                    type="checkbox"
                    checked={markPreviousBreached}
                    onChange={(e) => setMarkPreviousBreached(e.target.checked)}
                    style={{ accentColor: "var(--primary)" }}
                  />
                  Mark previous account as Breached / Archived
                </label>
              </div>

              <div style={{ display: "flex", gap: "1rem", justifyContent: "flex-end" }}>
                <button
                  type="button"
                  className="btn btn-outline"
                  onClick={() => setShowResetAccountModal(false)}
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="btn btn-primary"
                  disabled={isCreatingAccount}
                >
                  {isCreatingAccount ? "Setting Up..." : "🚀 Launch New Account"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </main>
  );
}
