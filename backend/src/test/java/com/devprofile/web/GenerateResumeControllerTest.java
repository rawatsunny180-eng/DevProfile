package com.devprofile.web;

import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.isNull;
import static org.mockito.Mockito.when;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import com.devprofile.dto.ResumeData;
import com.devprofile.service.ResumeAssemblyService;
import java.util.List;
import java.util.Map;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.boot.test.autoconfigure.web.servlet.WebMvcTest;
import org.springframework.http.MediaType;
import org.springframework.test.context.bean.override.mockito.MockitoBean;
import org.springframework.test.web.servlet.MockMvc;

// @WebMvcTest starts only the web layer (no database). addFilters = false skips security filters,
// so the request is treated as a guest (userId = null).
@WebMvcTest(GenerateResumeController.class)
@AutoConfigureMockMvc(addFilters = false)
class GenerateResumeControllerTest {

    @Autowired
    private MockMvc mvc;

    // A fake service: the test decides what it returns.
    @MockitoBean
    private ResumeAssemblyService assembly;

    @Test
    void returnsTheGeneratedResume() throws Exception {
        ResumeData data = new ResumeData(null, null, null, null, null, null, null, null, null, Map.of(),
                Map.of("github", "GitHub user not found"), List.of("Solved 50+ problems on Codeforces"), List.of());
        when(assembly.generate(any(), isNull())).thenReturn(data);

        mvc.perform(post("/api/resume").contentType(MediaType.APPLICATION_JSON)
                        .content("{\"githubUsername\":\"ghost\",\"codeforcesHandle\":\"tourist\"}"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.errors.github").value("GitHub user not found"))
                .andExpect(jsonPath("$.bullets[0]").value("Solved 50+ problems on Codeforces"));
    }

    @Test
    void rejectsInvalidLinkedInItem() throws Exception {
        // title is @NotBlank in ItemRequest, so this fails validation.
        mvc.perform(post("/api/resume").contentType(MediaType.APPLICATION_JSON)
                        .content("{\"linkedinItems\":[{\"type\":\"SKILL\",\"title\":\"\"}]}"))
                .andExpect(status().isBadRequest());
    }
}
