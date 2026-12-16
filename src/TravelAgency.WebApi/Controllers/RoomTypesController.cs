using Microsoft.AspNetCore.Mvc;
using TravelAgency.Application.Abstractions.Services;
using TravelAgency.Application.Features.RoomTypes;

namespace TravelAgency.WebApi.Controllers;

/// <summary>Типы номеров и коэффициенты цены.</summary>
[Route("api/v1/room-types")]
public class RoomTypesController(IRoomTypeService service)
    : DictionaryControllerBase<RoomTypeListItemDto, RoomTypeDto, CreateRoomTypeDto, UpdateRoomTypeDto>(service);
