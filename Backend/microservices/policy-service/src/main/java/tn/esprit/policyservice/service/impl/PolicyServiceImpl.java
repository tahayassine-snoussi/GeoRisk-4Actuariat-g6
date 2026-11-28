package tn.esprit.policyservice.service.impl;

import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;
import tn.esprit.policyservice.domain.entities.Policy;
import tn.esprit.policyservice.domain.enums.PolicyStatus;
import tn.esprit.policyservice.repository.PolicyRepository;
import tn.esprit.policyservice.service.interfaces.IPolicyService;
import tn.esprit.policyservice.web.dto.CoverageResponse;
import tn.esprit.policyservice.web.dto.PolicyPatchRequest;
import tn.esprit.policyservice.web.dto.PolicyProposalRequest;
import tn.esprit.policyservice.web.dto.PolicyResponse;

import java.util.List;
import java.util.UUID;

@Service
@Transactional
public class PolicyServiceImpl implements IPolicyService {

    private final PolicyRepository repository;

    public PolicyServiceImpl(PolicyRepository repository) {
        this.repository = repository;
    }

    @Override
    public PolicyResponse createProposal(PolicyProposalRequest request) {
        if (request.getEndDate().isBefore(request.getStartDate())) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST,
                    "endDate doit être postérieure à startDate");
        }
        if (repository.existsByQuoteId(request.getQuoteId())) {
            throw new ResponseStatusException(HttpStatus.CONFLICT,
                    "Une police existe déjà pour ce devis");
        }
        Policy policy = request.toEntity();
        policy.setPolicyNumber("POL-" + UUID.randomUUID().toString().substring(0, 8).toUpperCase());
        policy.setStatus(PolicyStatus.PROPOSED);
        return PolicyResponse.from(repository.save(policy));
    }

    @Override
    @Transactional(readOnly = true)
    public PolicyResponse findById(Long id) {
        return PolicyResponse.from(getOrThrow(id));
    }

    @Override
    public PolicyResponse patch(Long id, PolicyPatchRequest request) {
        Policy policy = getOrThrow(id);
        if (policy.getStatus() == PolicyStatus.EXPIRED || policy.getStatus() == PolicyStatus.CANCELLED) {
            throw new ResponseStatusException(HttpStatus.CONFLICT,
                    "Police " + policy.getStatus() + " : modification impossible");
        }
        if (request.getAnnualPremium() != null) policy.setAnnualPremium(request.getAnnualPremium());
        if (request.getCoverageLimit() != null) policy.setCoverageLimit(request.getCoverageLimit());
        if (request.getDeductible() != null) policy.setDeductible(request.getDeductible());
        if (request.getStatus() != null) policy.setStatus(request.getStatus());
        return PolicyResponse.from(repository.save(policy));
    }

    @Override
    @Transactional(readOnly = true)
    public CoverageResponse getCoverage(Long id) {
        return CoverageResponse.from(getOrThrow(id));
    }

    @Override
    @Transactional(readOnly = true)
    public List<PolicyResponse> findByZoneAndStatus(String zoneId, PolicyStatus status) {
        return repository.findByZoneIdAndStatus(zoneId, status).stream()
                .map(PolicyResponse::from)
                .toList();
    }

    private Policy getOrThrow(Long id) {
        return repository.findById(id).orElseThrow(() ->
                new ResponseStatusException(HttpStatus.NOT_FOUND, "Police introuvable : " + id));
    }
}