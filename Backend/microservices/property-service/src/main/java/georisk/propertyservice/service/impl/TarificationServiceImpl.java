package georisk.propertyservice.service.impl;

import georisk.propertyservice.client.ClientTarification;
import georisk.propertyservice.client.DemandeDevisDto;
import georisk.propertyservice.client.DevisDto;
import georisk.propertyservice.domain.entities.Propriete;
import georisk.propertyservice.service.interfaces.ITarificationService;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;

@Service
@RequiredArgsConstructor
public class TarificationServiceImpl implements ITarificationService {

    private final ClientTarification clientTarification;

    @Override
    public DevisDto demanderDevis(Propriete p) {
        DemandeDevisDto demande = new DemandeDevisDto(
                p.getIdPropriete(),
                p.getProprietaire().getKeycloakUserId(),
                p.getZoneId(),
                p.getType().name(),
                p.getEtage(),
                p.getAnneeConstruction(),
                p.getValeur(),
                null);
        return clientTarification.demanderDevis(demande);
    }
}