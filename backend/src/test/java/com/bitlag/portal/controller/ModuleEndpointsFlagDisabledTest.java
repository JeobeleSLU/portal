package com.bitlag.portal.controller;

import com.bitlag.portal.config.LegacyPortalProperties;
import com.bitlag.portal.entity.Student;
import com.bitlag.portal.service.AuthService;
import com.bitlag.portal.service.CurrentStudentService;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.context.bean.override.mockito.MockitoBean;
import org.springframework.test.web.servlet.MockMvc;

import static org.assertj.core.api.Assertions.assertThat;
import static org.hamcrest.Matchers.containsString;
import static org.mockito.Mockito.when;
import static org.springframework.security.test.web.servlet.request.SecurityMockMvcRequestPostProcessors.user;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

/**
 * Mirror image of {@link ModuleEndpointsFlagEnabledTest}: with the flags pinned to {@code false}
 * the real {@code PortalQueryService.requireEnabled(...)} throws and the existing
 * <strong>501 {@code MODULE_NOT_AVAILABLE}</strong> contract still holds, so the module can be
 * withdrawn at runtime without a code change.
 *
 * <p>The flags are pinned explicitly rather than inherited from {@code application-test.yml} so
 * this test keeps asserting the withdrawn state even if the test profile's default is ever
 * flipped.</p>
 */
@SpringBootTest(properties = {
        "portal.modules.schedule.enabled=false",
        "portal.modules.soa.enabled=false"
})
@AutoConfigureMockMvc
@ActiveProfiles("test")
class ModuleEndpointsFlagDisabledTest {

    @Autowired
    private MockMvc mockMvc;

    @Autowired
    private LegacyPortalProperties properties;

    @Autowired
    private AuthService authService;

    @MockitoBean
    private CurrentStudentService currentStudentService;

    @BeforeEach
    void setUp() {
        when(currentStudentService.requireCurrentStudent()).thenReturn(Student.builder()
                .id(1L)
                .idNumber("2023-12345")
                .fullName("TEST STUDENT")
                .build());
    }

    @Test
    @DisplayName("Both module flags bind to disabled from configuration")
    void flagsBindToDisabled() {
        assertThat(properties.modules().schedule().enabled()).isFalse();
        assertThat(properties.modules().soa().enabled()).isFalse();
    }

    @Test
    @DisplayName("GET /api/schedule answers 501 MODULE_NOT_AVAILABLE while the flag is off")
    void scheduleAnswers501WhenDisabled() throws Exception {
        mockMvc.perform(get("/api/schedule").with(user("student").roles("STUDENT")))
                .andExpect(status().isNotImplemented())
                .andExpect(jsonPath("$.type").value(containsString("module-not-available")))
                .andExpect(jsonPath("$.title").value("Module Not Available"))
                .andExpect(jsonPath("$.status").value(501))
                .andExpect(jsonPath("$.data").doesNotExist());
    }

    @Test
    @DisplayName("GET /api/soa answers 501 MODULE_NOT_AVAILABLE while the flag is off")
    void soaAnswers501WhenDisabled() throws Exception {
        mockMvc.perform(get("/api/soa").with(user("student").roles("STUDENT")))
                .andExpect(status().isNotImplemented())
                .andExpect(jsonPath("$.type").value(containsString("module-not-available")))
                .andExpect(jsonPath("$.title").value("Module Not Available"))
                .andExpect(jsonPath("$.status").value(501))
                .andExpect(jsonPath("$.data").doesNotExist());
    }

    @Test
    @DisplayName("Disabling the flags removes both capabilities")
    void capabilitiesAreNotAdvertised() {
        assertThat(authService.capabilities())
                .contains("dashboard")
                .doesNotContain("schedule", "soa");
    }
}
