package com.devprofile.service;

import com.devprofile.dto.ItemRequest;
import com.devprofile.dto.LinkedInImportResult;
import com.devprofile.model.ResumeItemType;
import java.io.IOException;
import java.io.InputStream;
import java.time.LocalDate;
import java.util.ArrayList;
import java.util.HashSet;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.regex.Matcher;
import java.util.regex.Pattern;
import org.apache.pdfbox.Loader;
import org.apache.pdfbox.io.RandomAccessReadBuffer;
import org.apache.pdfbox.pdmodel.PDDocument;
import org.apache.pdfbox.pdmodel.PDPage;
import org.apache.pdfbox.text.PDFTextStripper;
import org.apache.pdfbox.text.TextPosition;
import org.springframework.stereotype.Service;

// Reads a LinkedIn "More > Save to PDF" file and guesses resume items from its text.
// The layout is a left sidebar (Contact, Top Skills, Certifications...) and a main column
// (name, Summary, Experience, Education). Parsing is best effort: the user reviews the result.
@Service
public class LinkedInImportService {

    private static final int MIN_TEXT_CHARS = 200;

    // Section headings LinkedIn prints on their own line (compared in lower case).
    private static final Set<String> HEADINGS = Set.of(
            "contact", "top skills", "skills", "languages", "certifications", "licenses & certifications",
            "honors-awards", "honors & awards", "publications", "patents", "summary", "experience",
            "education", "projects", "volunteer experience", "courses", "organizations", "recommendations");

    private static final String DATE = "(?:[A-Za-z]+\\s+)?\\d{4}";
    // "January 2020 - Present (4 years 11 months)" or "2018 - 2020"
    private static final Pattern DATE_RANGE = Pattern.compile(
            "^(" + DATE + ")\\s*[-–]\\s*(" + DATE + "|Present)\\s*(?:\\(.*\\))?$", Pattern.CASE_INSENSITIVE);
    // Total time at a company with several roles, e.g. "3 years 2 months"
    private static final Pattern DURATION = Pattern.compile(
            "^(?:\\d+\\s+years?)?\\s*(?:\\d+\\s+months?)?$|^less than a year$", Pattern.CASE_INSENSITIVE);
    // Education detail line: "Bachelor of Technology, Computer Science · (2015 - 2019)"
    private static final Pattern EDU_DATES = Pattern.compile(
            "\\((" + DATE + ")(?:\\s*[-–]\\s*(" + DATE + "|Present))?\\)\\s*$", Pattern.CASE_INSENSITIVE);
    private static final Pattern PAGE_FOOTER = Pattern.compile("^Page \\d+ of \\d+$", Pattern.CASE_INSENSITIVE);
    private static final List<String> MONTHS =
            List.of("jan", "feb", "mar", "apr", "may", "jun", "jul", "aug", "sep", "oct", "nov", "dec");

    public LinkedInImportResult parse(InputStream in) throws IOException {
        ColumnStripper stripper = new ColumnStripper();
        try (PDDocument doc = Loader.loadPDF(new RandomAccessReadBuffer(in))) {
            stripper.getText(doc); // fills stripper.left and stripper.right
        }
        List<String> left = clean(stripper.left);
        List<String> right = clean(stripper.right);

        int chars = 0;
        for (String l : left) chars += l.length();
        for (String l : right) chars += l.length();
        if (chars < MIN_TEXT_CHARS) {
            return new LinkedInImportResult(List.of(), "Very little text was found in this PDF (it may be a scanned image). "
                    + "On LinkedIn open your profile, choose More > Save to PDF, and upload that file.");
        }

        // Split each column into sections, then merge (a heading can be in either column).
        Map<String, List<String>> sections = sections(left);
        sections(right).forEach((k, v) -> sections.computeIfAbsent(k, x -> new ArrayList<>()).addAll(v));

        List<ItemRequest> items = new ArrayList<>();
        items.addAll(experience(get(sections, "experience")));
        items.addAll(education(get(sections, "education")));
        items.addAll(certifications(get(sections, "certifications", "licenses & certifications")));
        items.addAll(skills(get(sections, "top skills", "skills")));

        String warning = items.isEmpty()
                ? "No experience, education, certifications or skills were found. Is this a LinkedIn profile PDF?"
                : null;
        return new LinkedInImportResult(items, warning);
    }

    // ---------- text extraction ----------

    // A PDFTextStripper that sorts each line into the left (sidebar) or right (main) column,
    // based on where the line starts on the page. A one-column PDF ends up all in "left": still fine.
    private static class ColumnStripper extends PDFTextStripper {
        final List<String> left = new ArrayList<>();
        final List<String> right = new ArrayList<>();
        private final StringBuilder line = new StringBuilder();
        private Boolean lineIsLeft; // null = nothing written on the current line yet
        private float pageWidth;

        ColumnStripper() throws IOException {
        }

        @Override
        protected void startPage(PDPage page) throws IOException {
            pageWidth = page.getMediaBox().getWidth();
            super.startPage(page);
        }

        @Override
        protected void writeString(String text, List<TextPosition> positions) {
            if (lineIsLeft == null && !positions.isEmpty()) {
                lineIsLeft = positions.get(0).getXDirAdj() < pageWidth * 0.3f; // sidebar = left 30%
            }
            line.append(text);
        }

        @Override
        protected void writeWordSeparator() {
            line.append(' ');
        }

        @Override
        protected void writeLineSeparator() {
            flushLine();
        }

        @Override
        protected void endPage(PDPage page) throws IOException {
            flushLine();
            super.endPage(page);
        }

        private void flushLine() {
            if (!line.isEmpty()) {
                (Boolean.TRUE.equals(lineIsLeft) ? left : right).add(line.toString());
            }
            line.setLength(0);
            lineIsLeft = null;
        }
    }

    // Trim, turn non-breaking spaces into spaces, drop empty lines and "Page 1 of 3" footers.
    private static List<String> clean(List<String> raw) {
        List<String> out = new ArrayList<>();
        for (String s : raw) {
            String t = s.replace(' ', ' ').trim().replaceAll("\\s+", " ");
            if (!t.isEmpty() && !PAGE_FOOTER.matcher(t).matches()) out.add(t);
        }
        return out;
    }

    // Groups lines under the heading above them. Lines before the first heading are skipped.
    private static Map<String, List<String>> sections(List<String> lines) {
        Map<String, List<String>> map = new LinkedHashMap<>();
        List<String> current = null;
        for (String l : lines) {
            String key = l.toLowerCase();
            if (HEADINGS.contains(key)) {
                current = map.computeIfAbsent(key, k -> new ArrayList<>());
            } else if (current != null) {
                current.add(l);
            }
        }
        return map;
    }

    private static List<String> get(Map<String, List<String>> sections, String... keys) {
        List<String> out = new ArrayList<>();
        for (String k : keys) out.addAll(sections.getOrDefault(k, List.of()));
        return out;
    }

    // ---------- section parsers ----------

    // Each role looks like: [Company] [optional total duration] Title, DateRange, [Location], description...
    // A second role at the same company has only Title and DateRange.
    private static List<ItemRequest> experience(List<String> lines) {
        List<Integer> dateLines = new ArrayList<>();
        for (int i = 1; i < lines.size(); i++) { // i >= 1: a role needs a title line above its dates
            if (DATE_RANGE.matcher(lines.get(i)).matches()) dateLines.add(i);
        }

        List<ItemRequest> items = new ArrayList<>();
        String company = null;
        int prevBodyStart = 0; // first line after the previous role's header
        int[] headerStarts = new int[dateLines.size()];
        int[] bodyStarts = new int[dateLines.size()];
        String[] titles = new String[dateLines.size()];
        String[] companies = new String[dateLines.size()];
        String[] locations = new String[dateLines.size()];

        for (int k = 0; k < dateLines.size(); k++) {
            int d = dateLines.get(k);
            int headerStart = d - 1; // the title line
            if (d - 2 >= prevBodyStart) {
                String before = lines.get(d - 2);
                if (isDuration(before) && d - 3 >= prevBodyStart) {
                    company = lines.get(d - 3);
                    headerStart = d - 3;
                } else if (d - 2 == prevBodyStart || looksLikeName(before)) {
                    company = before;
                    headerStart = d - 2;
                }
            }
            // Location: a short line right after the dates, unless it is the next role's title.
            int nextTitle = k + 1 < dateLines.size() ? dateLines.get(k + 1) - 1 : lines.size();
            int bodyStart = d + 1;
            if (d + 1 < nextTitle && looksLikeLocation(lines.get(d + 1))) {
                locations[k] = lines.get(d + 1);
                bodyStart = d + 2;
            }
            headerStarts[k] = headerStart;
            bodyStarts[k] = bodyStart;
            titles[k] = lines.get(d - 1);
            companies[k] = company;
            prevBodyStart = bodyStart;
        }

        for (int k = 0; k < dateLines.size(); k++) {
            int bodyEnd = k + 1 < dateLines.size() ? headerStarts[k + 1] : lines.size();
            String description = bodyStarts[k] < bodyEnd
                    ? String.join("\n", lines.subList(bodyStarts[k], bodyEnd))
                    : null;
            Matcher m = DATE_RANGE.matcher(lines.get(dateLines.get(k)));
            m.matches();
            items.add(item(ResumeItemType.EXPERIENCE, titles[k], companies[k], locations[k],
                    parseDate(m.group(1)), parseDate(m.group(2)), description, k));
        }
        return items;
    }

    // Each school looks like: School name (may wrap), then "Degree, Field · (2015 - 2019)" (may wrap).
    private static List<ItemRequest> education(List<String> raw) {
        // Join a detail line that wrapped: it has "(" but its ")" is on the next line.
        List<String> lines = new ArrayList<>();
        for (int i = 0; i < raw.size(); i++) {
            String l = raw.get(i);
            if (l.contains("(") && !l.contains(")") && i + 1 < raw.size()) l = l + " " + raw.get(++i);
            lines.add(l);
        }

        List<ItemRequest> items = new ArrayList<>();
        String school = null;
        for (int i = 0; i < lines.size(); i++) {
            String l = lines.get(i);
            if (isEduDetail(l)) {
                Matcher m = EDU_DATES.matcher(l);
                LocalDate start = null, end = null;
                String degree = l;
                if (m.find()) {
                    start = parseDate(m.group(1));
                    end = m.group(2) != null ? parseDate(m.group(2)) : null;
                    degree = l.substring(0, m.start());
                }
                degree = degree.replace("·", " ").trim().replaceAll("[,\\s]+$", "");
                String title = !degree.isBlank() ? degree : school;
                if (title != null) items.add(item(ResumeItemType.EDUCATION, title, school, null, start, end, null, items.size()));
                school = null;
            } else if (school != null && i + 1 < lines.size() && isEduDetail(lines.get(i + 1))) {
                school = school + " " + l; // school name wrapped onto two lines
            } else {
                if (school != null) items.add(item(ResumeItemType.EDUCATION, school, school, null, null, null, null, items.size()));
                school = l;
            }
        }
        if (school != null) items.add(item(ResumeItemType.EDUCATION, school, school, null, null, null, null, items.size()));
        return items;
    }

    // One certification per line; a line that clearly continues the previous one is joined to it.
    private static List<ItemRequest> certifications(List<String> lines) {
        List<String> names = new ArrayList<>();
        for (String l : lines) {
            if (!names.isEmpty() && continuesPrevious(names.get(names.size() - 1), l)) {
                names.set(names.size() - 1, names.get(names.size() - 1) + " " + l);
            } else {
                names.add(l);
            }
        }
        List<ItemRequest> items = new ArrayList<>();
        for (String n : names) items.add(item(ResumeItemType.CERTIFICATION, n, null, null, null, null, null, items.size()));
        return items;
    }

    private static List<ItemRequest> skills(List<String> lines) {
        Set<String> seen = new HashSet<>();
        List<ItemRequest> items = new ArrayList<>();
        for (String s : lines) {
            if (seen.add(s.toLowerCase())) items.add(item(ResumeItemType.SKILL, s, null, null, null, null, null, items.size()));
        }
        return items;
    }

    // ---------- helpers ----------

    // Builds an item that passes ItemRequest's validation (type set, title not blank, length limits).
    private static ItemRequest item(ResumeItemType type, String title, String org, String location,
                                    LocalDate start, LocalDate end, String description, int sortOrder) {
        return new ItemRequest(type, cut(title, 255), cut(org, 255), cut(location, 255),
                start, end, cut(description, 5000), null, sortOrder); // LinkedIn exports have no grade
    }

    private static String cut(String s, int max) {
        return s == null || s.length() <= max ? s : s.substring(0, max);
    }

    // "January 2020" or "Jan 2020" -> 2020-01-01, "2020" -> 2020-01-01, "Present" -> null (= ongoing).
    private static LocalDate parseDate(String s) {
        if (s == null || s.equalsIgnoreCase("present")) return null;
        String[] parts = s.trim().split("\\s+");
        int year = Integer.parseInt(parts[parts.length - 1]);
        int month = 1;
        if (parts.length > 1 && parts[0].length() >= 3) {
            int idx = MONTHS.indexOf(parts[0].substring(0, 3).toLowerCase());
            if (idx >= 0) month = idx + 1;
        }
        return LocalDate.of(year, month, 1);
    }

    private static boolean isDuration(String s) {
        return DURATION.matcher(s).matches() && (s.matches(".*\\d.*") || s.equalsIgnoreCase("less than a year"));
    }

    private static boolean isEduDetail(String s) {
        return s.contains("·") || EDU_DATES.matcher(s).find();
    }

    // Company names are short and are not sentences or bullet points.
    private static boolean looksLikeName(String s) {
        return s.length() <= 60 && !s.endsWith(".") && !s.startsWith("-") && !s.startsWith("•");
    }

    private static boolean looksLikeLocation(String s) {
        return s.length() <= 60 && !s.endsWith(".")
                && (s.contains(",") || s.matches("(?i).*\\b(remote|area|hybrid|on-site)\\b.*"));
    }

    private static boolean continuesPrevious(String prev, String line) {
        return Character.isLowerCase(line.charAt(0))
                || prev.matches("(?i).*(&|-|,| and| of| for| in)$");
    }
}
