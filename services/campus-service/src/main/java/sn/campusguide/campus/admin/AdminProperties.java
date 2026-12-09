package sn.campusguide.campus.admin;

import org.springframework.boot.context.properties.ConfigurationProperties;

import java.time.Duration;

/**
 * Réglages de l'outil d'administration ({@code campus.admin.*}, voir application.yaml).
 *
 * @param actif              false : outil désactivé (profil 5g, pour qu'il ne soit jamais joignable depuis le réseau des visiteurs)
 * @param jwtSecret          clé de signature des jetons (HS256), 32 caractères au moins
 * @param dureeJeton         durée de validité d'un jeton de connexion
 * @param identifiantInitial premier compte ADMIN, créé au démarrage si aucun compte n'existe
 * @param motDePasseInitial  son mot de passe
 * @param navigationUrl      navigation-service, prévenu à chaque publication pour recharger le graphe
 */
@ConfigurationProperties("campus.admin")
public record AdminProperties(boolean actif, String jwtSecret, Duration dureeJeton,
                              String identifiantInitial, String motDePasseInitial, String navigationUrl) {}
