package com.devprofile.dto;

import java.util.Map;

// The JSON body of every error response. "fields" lists validation errors per field (or is empty).
public record ApiError(int status, String error, String message, Map<String, String> fields) {
}
