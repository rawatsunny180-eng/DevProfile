package com.devprofile.web;

import com.devprofile.dto.ItemDto;
import com.devprofile.dto.ItemRequest;
import com.devprofile.model.ResumeItemType;
import com.devprofile.service.ItemService;
import jakarta.validation.Valid;
import java.util.List;
import org.springframework.http.HttpStatus;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.*;

@RestController
@RequestMapping("/api/items")
public class ItemController {

    private final ItemService itemService;

    public ItemController(ItemService itemService) {
        this.itemService = itemService;
    }

    // GET /api/items or GET /api/items?type=SKILL; sorted by sortOrder.
    @GetMapping
    public List<ItemDto> list(@AuthenticationPrincipal Long userId,
            @RequestParam(required = false) ResumeItemType type) {
        return itemService.list(userId, type);
    }

    @PostMapping
    @ResponseStatus(HttpStatus.CREATED) // 201 instead of 200
    public ItemDto create(@AuthenticationPrincipal Long userId, @Valid @RequestBody ItemRequest body) {
        return itemService.create(userId, body);
    }

    @PutMapping("/{id}")
    public ItemDto update(@AuthenticationPrincipal Long userId, @PathVariable Long id,
            @Valid @RequestBody ItemRequest body) {
        return itemService.update(userId, id, body);
    }

    @DeleteMapping("/{id}")
    @ResponseStatus(HttpStatus.NO_CONTENT) // 204, empty body
    public void delete(@AuthenticationPrincipal Long userId, @PathVariable Long id) {
        itemService.delete(userId, id);
    }
}
