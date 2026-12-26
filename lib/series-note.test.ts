import { describe, expect, it } from "vitest";
import { readSeriesNote } from "@/lib/series-note";

describe("readSeriesNote", () => {
  it.each([
    ["Leviathan Wakes (The Expanse, Book 1)", "Leviathan Wakes", "The Expanse", 1],
    ["Leviathan Wakes [Expanse Series #1]", "Leviathan Wakes", "Expanse", 1],
    ["Leviathan Wakes: The Expanse #1", "Leviathan Wakes", "The Expanse", 1],
    ["Leviathan Wakes - The Expanse, Book 1", "Leviathan Wakes", "The Expanse", 1],
    ["The Expanse Book 1: Leviathan Wakes", "Leviathan Wakes", "The Expanse", 1],
    ["The Expanse #1 - Leviathan Wakes", "Leviathan Wakes", "The Expanse", 1],
    ["The Churn (The Expanse, Vol. 3.5)", "The Churn", "The Expanse", 3.5],
  ])("reads %j", (title, ownTitle, seriesName, number) => {
    expect(readSeriesNote(title)).toEqual({ ownTitle, seriesName, number });
  });

  it.each([
    "",
    "Nemesis",
    "Dracula (Book 1)",
    "Dracula: Book 1",
    "Dracula (Second Edition, Volume 1)",
    "Calculus: Early Transcendentals, Volume 2",
    "CompTIA Security+ Study Guide: Exam SY0-701",
    "60 seconds & you're hired!",
    "The Expanse #1",
  ])("finds no series in %j", (title) => {
    expect(readSeriesNote(title)).toBeNull();
  });
});
