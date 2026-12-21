package tn.esprit.policyservice.service.interfaces;

import org.springframework.security.oauth2.jwt.Jwt;
import tn.esprit.policyservice.domain.enums.PolicyStatus;
import tn.esprit.policyservice.web.dto.CoverageResponse;
import tn.esprit.policyservice.web.dto.PolicyPatchRequest;
import tn.esprit.policyservice.web.dto.PolicyProposalRequest;
import tn.esprit.policyservice.web.dto.PolicyResponse;

import java.util.List;

public interface IPolicyService {

    /**
     * CLIENT : le propriétaire est lu depuis le jeton (property-service /me), 403 si le corps en donne un autre.
     * ADMIN : propriétaire du corps, rattaché à son compte Keycloak.
     */
    PolicyResponse createProposal(PolicyProposalRequest request, Jwt caller, boolean admin);

    /** ownerKeycloakId non null : la police doit appartenir à ce client, sinon 404. */
    PolicyResponse findById(Long id, String ownerKeycloakId);

    /** ownerKeycloakId non null : seulement les polices de ce client (null = toutes, pour ADMIN). */
    List<PolicyResponse> search(Long proprietaireId, Long proprieteId, PolicyStatus status, String zoneId,
                                String ownerKeycloakId);

    PolicyResponse patch(Long id, PolicyPatchRequest request);

    CoverageResponse getCoverage(Long id);

    List<PolicyResponse> findByZoneAndStatus(String zoneId, PolicyStatus status);
}