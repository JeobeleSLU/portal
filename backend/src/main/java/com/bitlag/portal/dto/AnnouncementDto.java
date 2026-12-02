package com.bitlag.portal.dto;

/** Dashboard announcement row. */
public record AnnouncementDto(Long id, String title, String linkUrl, Integer displayOrder) {
}
