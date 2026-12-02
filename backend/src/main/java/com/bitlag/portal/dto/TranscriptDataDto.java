package com.bitlag.portal.dto;

import java.util.List;

/** Transcript payload. */
public record TranscriptDataDto(List<TranscriptTermDto> terms) {
}
