package com.agile.agile_project.controller;

import com.agile.agile_project.dto.BurndownDTO;
import com.agile.agile_project.model.Sprint;
import com.agile.agile_project.service.SprintService;
import com.agile.agile_project.service.burndown.BurndownService;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.responses.ApiResponse;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.*;

import java.util.List;

@RestController
@RequestMapping("/api/sprints")
public class SprintController {

    private final SprintService service;
    private final BurndownService burndownService;

    public SprintController(SprintService service, BurndownService burndownService) {
        this.service = service;
        this.burndownService = burndownService;
    }

    @PreAuthorize("hasRole('SCRUM_MASTER')")
    @PostMapping
    public Sprint create(@RequestBody Sprint sprint) {
        return service.save(sprint);
    }

    @PreAuthorize("hasAnyRole('PO','SCRUM_MASTER')")
    @GetMapping
    public List<Sprint> getAll() {
        return service.getAll();
    }

    @GetMapping("/{id}")
    public Sprint getById(@PathVariable Long id) {
        return service.getById(id);
    }

    @Operation(summary = "Burndown du sprint",
            description = "Pour chaque jour du sprint (début et fin inclus) : travail restant réel en fin de "
                    + "journée, reconstitué depuis l'historique des statuts, et ligne idéale. En story points si "
                    + "au moins une story du sprint est estimée (une story sans estimation compte pour 1), sinon "
                    + "en nombre de stories. Accessible à tous les rôles authentifiés.")
    @ApiResponse(responseCode = "200", description = "Burndown calculé")
    @ApiResponse(responseCode = "400", description = "Sprint sans dates ou dates incohérentes")
    @ApiResponse(responseCode = "404", description = "Sprint introuvable")
    @PreAuthorize("isAuthenticated()")
    @GetMapping("/{id}/burndown")
    public BurndownDTO burndown(@PathVariable Long id) {
        return burndownService.burndown(id);
    }
}
