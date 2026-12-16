package tn.esprit.policyservice.service.interfaces;

import tn.esprit.policyservice.domain.enums.PolicyStatus;
import tn.esprit.policyservice.web.dto.CoverageResponse;
import tn.esprit.policyservice.web.dto.PolicyPatchRequest;
import tn.esprit.policyservice.web.dto.PolicyProposalRequest;
import tn.esprit.policyservice.web.dto.PolicyResponse;

import java.util.List;

public interface IPolicyService {

    PolicyResponse createProposal(PolicyProposalRequest request);

    PolicyResponse findById(Long id);

    List<PolicyResponse> search(Long proprietaireId, Long proprieteId, PolicyStatus status, String zoneId);

    PolicyResponse patch(Long id, PolicyPatchRequest request);

    CoverageResponse getCoverage(Long id);

    List<PolicyResponse> findByZoneAndStatus(String zoneId, PolicyStatus status);
}