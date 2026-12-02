package com.bitlag.portal.integration.legacy.dto;

public record Announcement(
    String title,
    String linkUrl,
    int displayOrder
) {}
