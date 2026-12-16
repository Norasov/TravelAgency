using Asp.Versioning;
using Microsoft.AspNetCore.Mvc;
using TravelAgency.Application.Abstractions.Services;
using TravelAgency.Application.Features.Countries;

namespace TravelAgency.WebApi.Controllers;

/// <summary>Справочник стран.</summary>
[ApiVersion("1.0")]
[Route("api/v{version:apiVersion}/countries")]
public class CountriesController(ICountryService service)
    : DictionaryControllerBase<CountryListItemDto, CountryDto, CreateCountryDto, UpdateCountryDto>(service);
