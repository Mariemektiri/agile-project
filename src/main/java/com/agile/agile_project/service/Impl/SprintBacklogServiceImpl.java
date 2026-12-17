package com.agile.agile_project.service.Impl;

import com.agile.agile_project.exception.SprintBacklogNotFoundException;
import com.agile.agile_project.model.SprintBacklog;
import com.agile.agile_project.repository.SprintBacklogRepository;
import com.agile.agile_project.service.SprintBacklogService;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.List;

@Service
@Transactional
public class SprintBacklogServiceImpl implements SprintBacklogService {

    private final SprintBacklogRepository repository;

    public SprintBacklogServiceImpl(SprintBacklogRepository repository) {
        this.repository = repository;
    }

    @Override
    public SprintBacklog save(SprintBacklog sb) {
        sb.setId(null); // creation : un id fourni par le client ecraserait un element existant
        return repository.save(sb);
    }

    @Override
    public SprintBacklog getById(Long id) {
        return repository.findById(id)
                .orElseThrow(() -> new SprintBacklogNotFoundException(id));
    }

    @Override
    public List<SprintBacklog> getAll() {
        return repository.findAll();
    }

    @Override
    public void delete(Long id) {
        if (!repository.existsById(id)) {
            throw new SprintBacklogNotFoundException(id);
        }
        repository.deleteById(id);
    }
}
