import { describe, it, expect } from "vitest";
import { isVideoFile, isAudioFile, buildFfmpegArgs } from "../../src/steps/extract.js";

describe("isVideoFile", () => {
  it("should return true for .mp4", () => { expect(isVideoFile("meeting.mp4")).toBe(true); });
  it("should return true for .webm", () => { expect(isVideoFile("meeting.webm")).toBe(true); });
  it("should return false for .wav", () => { expect(isVideoFile("meeting.wav")).toBe(false); });
});

describe("isAudioFile", () => {
  it("should return true for .wav", () => { expect(isAudioFile("meeting.wav")).toBe(true); });
  it("should return true for .m4a", () => { expect(isAudioFile("meeting.m4a")).toBe(true); });
  it("should return false for .mp4", () => { expect(isAudioFile("meeting.mp4")).toBe(false); });
});

describe("buildFfmpegArgs", () => {
  it("should build correct ffmpeg args", () => {
    const args = buildFfmpegArgs("/input/meeting.mp4", "/output/audio.wav");
    expect(args).toEqual(["-i", "/input/meeting.mp4", "-vn", "-acodec", "pcm_s16le", "-ar", "16000", "-ac", "1", "-y", "/output/audio.wav"]);
  });
});
